import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '@/shared/components';
import { ClientApiError, clientRequest, errorMessage } from '@/client/api/http';
import {
  tripFlowApi, type ItineraryActivity as Activity, type ItineraryOverview as Overview,
  type ItineraryOverviewDay as Day, type PlanStatus, type TravelPlanResponse,
  type TripFeedbackResponse, type TripProgressResponse, type GoongVehicle,
} from '@/client/api/tripFlowApi';
import { placesApi } from '@/client/api/placesApi';
import { referenceApi } from '@/client/api/referenceApi';
import type { PlaceSummary, ReferenceItem } from '@/client/api/types';
import { weatherApi, type WeatherResponse } from '@/client/api/weatherApi';
import { isStormCode, weatherIconName } from '@/client/weather/weatherIcons';
import { CLIENT_ROUTES, itineraryDayPath, liveMapPath } from '@/client/routePaths';
import { useClientAuth } from '@/client/auth/clientAuthContext';
import { useClientSettings } from '@/client/traveller/clientSettings';
import { useGpsTracker } from '@/client/traveller/navigation/useGpsTracker';
import {
  FAR_TRAVEL_MINUTES, DAILY_TRAVEL_WARNING, getDayTravel, hasTimeSlot,
} from '@/client/traveller/dayTravel';
import DailyItineraryMap from '@/client/traveller/components/DailyItineraryMap';
import Avatar from '@/client/traveller/components/Avatar';
import PlaceHighlightList from '@/client/traveller/components/PlaceHighlightList';
import TripFeedbackModal from '@/client/traveller/components/TripFeedbackModal';
import PageBar from '@/client/ui/PageBar';
import { ConfirmDialog, Dialog, NoticeToast } from '@/client/ui/Overlay';
import { useNotice } from '@/client/ui/useNotice';

const card = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5';
const button = 'inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50';
const primary = button + ' bg-cyan-700 text-white hover:bg-cyan-800';
const light = button + ' bg-cyan-50 text-cyan-800 hover:bg-cyan-100';
const field = 'mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white p-2.5 text-sm';
const warning = 'rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950';
const statuses: Record<PlanStatus, string> = {
  DRAFT: 'Bản nháp', PLANNED: 'Đã lên kế hoạch', IN_PROGRESS: 'Đang diễn ra',
  COMPLETED: 'Đã hoàn thành', CANCELLED: 'Đã hủy',
};
const actions = [
  ['time', 'schedule', 'Đổi giờ'],
  ['replace', 'edit_location_alt', 'Thay địa điểm'],
  ['swap', 'swap_horiz', 'Hoán đổi'],
] as const;

type Mode = (typeof actions)[number][0];
type Target = { day: Day; mode: 'add' } | { day: Day; mode: Mode; item: Activity };
type Data = { trip: Overview; plan: TravelPlanResponse | null; progress: TripProgressResponse | null };
type Forecasts = Map<number, WeatherResponse>;

const money = (n: number | null, unit: string) =>
  n == null ? 'Chưa ước tính' : n.toLocaleString('vi-VN') + ' ' + unit;
const date = (s: string) => s?.split('-').reverse().join('/') || 'Chưa cập nhật';
const temp = (n: number | null) => n == null ? '—' : Math.round(n) + '°';
const known = (n: number | null | undefined): n is number => n != null && Number.isFinite(n) && n >= 0;
const distance = (m?: number | null) => !known(m) ? '' : m < 1000
  ? ` · ${Math.round(m)} m` : ` · ${(m / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} km`;

function duration(n: number) {
  const h = Math.floor(n / 60);
  return h ? `${h} giờ${n % 60 ? ' ' + n % 60 + ' phút' : ''}` : `${n} phút`;
}

function today(offset = 0) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' })
    .format(Date.now() + offset * 86_400_000);
}

function seconds(value: string | null) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d(?:\.\d+)?))?$/.exec(value ?? '');
  return match ? +match[1] * 3600 + +match[2] * 60 + Number(match[3] ?? 0) : NaN;
}

function timed(a: Activity) {
  return hasTimeSlot(a) && seconds(a.endTime) > seconds(a.startTime);
}

function slot(a: Activity) {
  return timed(a) ? `${a.startTime?.slice(0, 5)} – ${a.endTime?.slice(0, 5)}` : 'Chưa có khung giờ phù hợp';
}

function nextSlot(day: Day) {
  const ends = day.activities.filter((a) => a.status === 'PLANNED' && timed(a))
    .map((a) => Math.ceil(seconds(a.endTime) / 60));
  const start = ends.length ? Math.max(...ends) + 30 : 540;
  const hhmm = (n: number) => new Date(n * 60000).toISOString().slice(11, 16);
  return start >= 1410 ? ['', ''] : [hhmm(start), hhmm(Math.min(start + 120, 1410))];
}

function jump(id: string) {
  const element = document.getElementById(id);
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

const marker = /^\s*\[Cảnh báo lịch trình\]\s*/i;
const crossing = /Lịch (?:ban đầu )?có chặng dài giữa khu vực /i;

function messages(input: unknown): string[] {
  const list = Array.isArray(input) ? input : [input];
  return [...new Set(list.flatMap((v) => typeof v === 'string' ? v.split(/\r?\n/) : [])
    .map((s) => s.replace(marker, '').trim()).filter(Boolean))];
}

function buildSchedule({ trip, plan, progress }: Data, generated: string[]) {
  const days = [...trip.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const areas = new Map<string, Set<number>>();
  const addArea = (msg: string, nums: number[]) => {
    const group = areas.get(msg) ?? new Set<number>();
    for (const n of nums) group.add(n);
    areas.set(msg, group);
  };
  for (const a of trip.areaWarnings ?? []) {
    for (const msg of messages(a.message)) addArea(msg, a.dayNumbers ?? []);
  }

  // Lịch cũ có thể ghép cảnh báo khu vực vào cuối ghi chú của một điểm.
  function separate(lines: string[], n: number) {
    const local = new Set<string>();
    for (const line of lines) {
      const i = areas.has(line) ? 0 : line.search(crossing);
      if (i >= 0) addArea(line.slice(i), [n]);
      const text = i < 0 ? line : line.slice(0, i).trim();
      if (text) local.add(text);
    }
    return [...local];
  }

  const source = days.map((day) => {
    const local = separate(messages(day.warnings ?? day.notes), day.dayNumber);
    const items = [...day.activities].sort((a, b) => a.itemOrder - b.itemOrder).map((a) => {
      const lines = a.notes?.split(/\r?\n/) ?? [];
      const note = a.personalNotes ?? lines.filter((s) => !marker.test(s)).join('\n').trim();
      const alerts = separate(messages(a.warnings ?? lines.filter((s) => marker.test(s))), day.dayNumber);
      return { a, note, alerts: alerts.filter((s) => !local.includes(s)) };
    });
    return { day, local, items };
  });

  for (const msg of generated) {
    if (!crossing.test(msg) || areas.has(msg)) continue;
    const nums = msg.match(/vào các ngày\s+([\d,\s]+)/i)?.[1].split(',').map(Number) ?? [];
    if (nums.length > 1) addArea(msg.slice(msg.search(crossing)), nums);
  }
  const shown = new Set([...areas.keys(), ...source.flatMap((r) =>
    [...r.local, ...r.items.flatMap((s) => s.alerts)])]);
  const extra = generated.filter((msg) => {
    const text = msg.replace(/^Ngày\s+\d+\s*-\s*.*?:\s*(?=\[Cảnh báo lịch trình\])/i, '')
      .replace(/^Ngày\s+\d+\s*:\s*/i, '').replace(marker, '');
    return !shown.has(msg) && !shown.has(text);
  });

  // Dữ liệu tiến độ và lịch phải cùng phiên bản trước khi cho phép thao tác.
  const states = new Map(progress?.days?.map((d) => [d.dayId, d]));
  const complete = !!plan && !!progress && progress.planId === trip.planId &&
    progress.itineraryId === trip.itineraryId && days.every((d) => {
      const state = states.get(d.dayId);
      return state?.dayNumber === d.dayNumber && !!state.status;
    });
  const active = complete && trip.status === 'ACTIVE' &&
    ['DRAFT', 'PLANNED', 'IN_PROGRESS'].includes(plan.status) &&
    ['NOT_STARTED', 'IN_PROGRESS'].includes(progress.status);

  const rows = source.map(({ day, local, items }) => {
    const state = complete ? states.get(day.dayId) : undefined;
    const editable = active && state?.status === 'NOT_STARTED';
    const progressById = new Map(state?.activities?.map((a) => [a.itemId, a]));
    const cross = [...areas.values()].some((nums) => nums.has(day.dayNumber));

    // Chỉ tính các chặng nối hai điểm đã xếp giờ. Chặng từ nơi xuất phát được tính riêng ở Backend.
    let broken = false;
    const activities = items.map(({ a }) => {
      if (a.status !== 'PLANNED' && a.status !== undefined) return a;
      if (!timed(a)) {
        if (a.startTime && a.endTime) broken = true;
        return { ...a, hasTimeSlot: false };
      }
      if (!broken) return a;
      // Chặng cũ có thể xuất phát từ một điểm vừa bị loại vì sai giờ.
      broken = false;
      return { ...a, travelTimeMinutes: null, travelDistanceMeters: null };
    });
    const travel = getDayTravel({ activities });
    const order = new Map(travel.scheduled.map((a, i) => [a.itemId, i + 1]));
    const pending = new Set(travel.unscheduled.map((a) => a.itemId));
    const stops = items.map((s) => {
      const index = order.get(s.a.itemId);
      const a = index ? travel.scheduled[index - 1] : s.a;
      const previous = index && index > 1 ? travel.scheduled[index - 2] : null;
      const tracking = progressById.get(a.itemId);
      const far = !!previous && known(a.travelTimeMinutes) && a.travelTimeMinutes > FAR_TRAVEL_MINUTES;
      return {
        ...s, a, index, previous, far, pending: pending.has(a.itemId), status: tracking?.status,
        canEdit: editable && a.status === 'PLANNED' && tracking?.activityProgressId == null &&
          (!tracking || tracking.status === 'PENDING'),
      };
    });
    const flagged = !!(cross || local.length || day.hasWarnings || stops.some((s) => s.alerts.length) ||
      travel.exceedsDailyTravelLimit || travel.longTravelCount || travel.unknownLegCount || travel.unscheduledCount);
    return { day, state: state?.status, editable, cross, travel, stops, local, flagged };
  });
  return { rows, areas, active, complete, extra };
}

type Schedule = ReturnType<typeof buildSchedule>;
type Row = Schedule['rows'][number];
type Saved = { day: number; itineraryId: number; before: number | null };

function travelTotal(rows: Row[]) {
  if (rows.some((r) => r.travel.unknownLegCount > 0)) return null;
  return rows.reduce((sum, r) => sum + r.travel.knownTravelMinutes, 0);
}

function Warnings({ schedule }: { schedule: Schedule }) {
  const { rows, areas, extra } = schedule;
  const flagged = rows.filter((r) => r.flagged);
  if (!flagged.length && !areas.size && !extra.length) return null;
  const heavy = rows.filter((r) => r.travel.exceedsDailyTravelLimit).length;
  const pending = rows.reduce((sum, r) => sum + r.travel.unscheduledCount, 0);
  const unknown = rows.reduce((sum, r) => sum + r.travel.unknownLegCount, 0);
  const long = rows.flatMap((r) => r.stops.filter((s) => s.far).map((s) => ({ ...s, day: r.day })));
  return (
    <section id="itinerary-warnings" tabIndex={-1} className={warning + ' scroll-mt-24 space-y-2'}>
      <h2 className="flex items-center gap-2 font-extrabold">
        <Icon name="warning" />
        {areas.size ? 'Di chuyển giữa các khu vực xa nhau trong nhiều ngày' : 'Lưu ý về lịch trình'}
      </h2>
      {[...areas].map(([msg, nums]) => (
        <div className="rounded-xl bg-white/80 p-3" key={msg}>
          <p className="font-semibold">{msg}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {rows.filter((r) => nums.has(r.day.dayNumber)).map(({ day }) => (
              <button key={day.dayId} className={light} onClick={() => jump(`itinerary-day-${day.dayId}`)}>
                Ngày {day.dayNumber} <Icon name="arrow_downward" />
              </button>
            ))}
          </div>
        </div>
      ))}
      {long.length > 0 && (
        <details open={areas.size > 0}>
          <summary className="cursor-pointer font-bold">{long.length} chặng dài hơn {FAR_TRAVEL_MINUTES} phút</summary>
          {long.map(({ a, previous, day }) => (
            <button key={a.itemId} className="block py-1 text-left font-semibold underline"
                    onClick={() => jump(`itinerary-activity-${a.itemId}`)}>
              Ngày {day.dayNumber} · {previous?.placeName} → {a.placeName} · {a.travelTimeMinutes} phút
            </button>
          ))}
        </details>
      )}
      {areas.size > 0 && rows.some((r) => r.cross && r.editable) && (
        <p>Chọn ngày cần xem rồi dùng <b>Hoán đổi</b> để đưa các điểm cùng khu vực về cùng ngày.</p>
      )}
      {flagged.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <b>{flagged.length} ngày cần xem lại</b>
          {flagged.filter((r) => !r.cross).map(({ day }) => (
            <button key={day.dayId} className={light} onClick={() => jump(`itinerary-day-${day.dayId}`)}>
              Ngày {day.dayNumber}
            </button>
          ))}
        </div>
      )}
      {heavy > 0 && <p>{heavy} ngày di chuyển trên {duration(DAILY_TRAVEL_WARNING)}.</p>}
      {pending > 0 && <p>{pending} địa điểm chưa có khung giờ phù hợp và chưa được đưa vào tuyến đường.</p>}
      {unknown > 0 && <p>{unknown} chặng chưa xác định được thời gian di chuyển.</p>}
      {extra.map((msg) => <p key={msg}>{msg}</p>)}
    </section>
  );
}

function EditButtons({ selected, choose }: { selected?: Mode; choose: (mode: Mode) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map(([mode, icon, label]) => (
        <button key={mode} className={selected === mode ? primary : light}
                aria-pressed={selected ? selected === mode : undefined} onClick={() => choose(mode)}>
          <Icon name={icon} className="text-base" /> {label}
        </button>
      ))}
    </div>
  );
}

function DayMap({ row, vehicle }: { row: Row; vehicle: GoongVehicle | null }) {
  const { locationEnabled } = useClientSettings();
  const [requested, setRequested] = useState(false);
  const gps = useGpsTracker(requested && locationEnabled);
  useEffect(() => {
    if (!locationEnabled) setRequested(false);
  }, [locationEnabled]);

  return (
    <DailyItineraryMap dayNumber={row.day.dayNumber} activities={row.travel.scheduled} vehicle={vehicle}
                       gps={{
                         ...gps,
                         fix: locationEnabled ? gps.fix : null,
                         message: locationEnabled ? gps.message : 'Định vị đang tắt trong Cài đặt.',
                         retry: () => {
                           if (!locationEnabled) return;
                           if (requested) gps.retry();
                           else setRequested(true);
                         },
                       }} />
  );
}

function DayCard({ row, trip, vehicle, forecasts, edit, start, starting, locked, active }: {
  row: Row;
  trip: Overview;
  vehicle: GoongVehicle | null;
  forecasts: Forecasts;
  edit: (target: Target) => void;
  start: () => void;
  starting: number | null;
  locked: boolean;
  active: boolean;
}) {
  const { day, stops, travel: t, local, state, cross } = row;
  const { dayNumber: n, visitDate } = day;
  const title = day.title?.trim() || `Ngày ${n}`;
  const daily = t.scheduled.map((a) => forecasts.get(a.placeId)?.daily?.find((d) => d.date === visitDate)).find(Boolean);
  const summary = t.totalTravelMinutes != null
    ? `Di chuyển dự kiến ${duration(t.totalTravelMinutes)}`
    : t.knownLegCount
      ? `Đã tính ${duration(t.knownTravelMinutes)} cho ${t.knownLegCount}/${t.legCount} chặng`
      : 'Chưa đủ dữ liệu để tính thời gian di chuyển';
  const groups = [
    { title: '', list: stops.filter((s) => s.index) },
    { title: state === 'IN_PROGRESS' || state === 'COMPLETED' ? 'Điểm chưa có giờ khi khởi hành' : 'Điểm chờ xếp giờ',
      list: stops.filter((s) => s.pending) },
    { title: 'Hoạt động khác', list: stops.filter((s) => !s.index && !s.pending) },
  ];

  return (
    <section id={`itinerary-day-${day.dayId}`} tabIndex={-1} aria-label={`Ngày ${n}`}
             className={card + ' scroll-mt-24 space-y-4 focus:outline-cyan-600'}>
      <header className="flex flex-wrap justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-extrabold text-cyan-900">
            {/^Ngày\s+\d+/i.test(title) ? title : `Ngày ${n} · ${title}`}
          </h3>
          <p>{date(visitDate)} · {t.scheduledCount} điểm đã xếp giờ
            {t.unscheduledCount > 0 && ` · ${t.unscheduledCount} điểm chờ`}</p>
          {t.legCount > 0 && <p className="font-semibold text-cyan-800">{summary}{distance(t.totalTravelDistanceMeters)}</p>}
          {daily && <p className="flex items-center gap-1">
            <Icon
              name={weatherIconName(daily.weatherCode)}
              filled
              className={isStormCode(daily.weatherCode) ? 'text-[#B45335]' : 'text-[#3B6FD8]'}
            />{' '}
            {temp(daily.temperatureMax)} / {temp(daily.temperatureMin)}
          </p>}
        </div>
        <div>Chi phí dự kiến<p className="font-bold">{money(day.estimatedCost, trip.currency)}</p></div>
      </header>

      {row.flagged && (
        <div className={warning}>
          <h4 className="font-bold">Lưu ý về lịch trình ngày {n}</h4>
          {cross && <button className="text-left underline" onClick={() => jump('itinerary-warnings')}>
            Xem cảnh báo di chuyển giữa các khu vực
          </button>}
          {local.map((msg) => <p key={msg}>{msg}</p>)}
          {t.exceedsDailyTravelLimit && !local.some((s) => /thời gian di chuyển/i.test(s)) && (
            <p>Thời gian đi lại vượt {duration(DAILY_TRAVEL_WARNING)}. Cân nhắc chuyển bớt điểm xa sang ngày khác.</p>
          )}
          {t.longTravelCount > 0 && <p>Có {t.longTravelCount} chặng dài hơn {FAR_TRAVEL_MINUTES} phút.</p>}
          {t.unknownLegCount > 0 && !local.some((s) => /chặng chưa rõ/i.test(s)) && (
            <p>Còn {t.unknownLegCount} chặng chưa tính được thời gian.</p>
          )}
          {t.unscheduledCount > 0 && <p>Tuyến đường chỉ gồm các điểm đã xếp giờ.
            {row.editable && ' Chọn Đổi giờ để xếp giờ cho điểm đang chờ.'}</p>}
          {!local.length && !cross && stops.some((s) => s.alerts.length) && <p>Xem lưu ý tại từng hoạt động bên dưới.</p>}
        </div>
      )}

      {!stops.length && <p className="text-center">Chưa có hoạt động</p>}
      {/* Bản đồ luôn hiện cạnh danh sách (màn rộng: cột phải 40%, dính khi cuộn; màn hẹp: nằm trên danh sách).
          Bản đồ chỉ nhận những điểm đã xếp giờ. */}
      <div className={t.scheduledCount > 0 ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_40%]' : ''}>
        <div className="min-w-0 space-y-4">
      {groups.map(({ title, list }) => list.length > 0 && (
        <div key={title}>
          {title && <h4 className="mb-2 font-bold text-amber-900">{title}</h4>}
          <ol className="space-y-3">
            {list.map(({ a, note, alerts, index, previous, far, canEdit, status }) => {
              const minutes = a.travelTimeMinutes;
              const hour = index && forecasts.get(a.placeId)?.hourly?.find((f) =>
                f.date === visitDate && seconds(f.time) === Math.min(23, Math.round(seconds(a.startTime) / 3600)) * 3600);
              return (
                <li key={a.itemId} id={`itinerary-activity-${a.itemId}`} tabIndex={-1}
                    className="scroll-mt-24 space-y-2 focus:outline-cyan-600">
                  {previous && (
                    <p className={far ? 'font-bold text-amber-800' : 'text-xs text-slate-600'}>
                      {far ? 'Chặng di chuyển dài' : 'Di chuyển dự kiến'} · {previous.placeName} → {a.placeName}
                      {' · '}{known(minutes) ? duration(minutes) : 'Chưa rõ thời gian'}
                      {distance(a.travelDistanceMeters)}{a.transportModeName && ` · ${a.transportModeName}`}
                    </p>
                  )}
                  <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <b className={index ? 'text-cyan-800' : 'text-amber-800'}>{slot(a)}</b>
                      {hour && <span className="flex items-center gap-1">
                        <Icon
                          name={weatherIconName(hour.weatherCode)}
                          filled
                          className={isStormCode(hour.weatherCode) ? 'text-[#B45335]' : 'text-[#3B6FD8]'}
                        />
                        {temp(hour.temperature)}
                      </span>}
                      <span>{money(a.estimatedCost, trip.currency)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      {a.imageUrl ? <img loading="lazy" src={a.imageUrl} alt="" className="h-14 w-14 rounded-xl object-cover" />
                        : <Icon name="place" className="text-2xl text-cyan-700" />}
                      <div className="min-w-0">
                        <h4 className="font-bold">{index && `${index}. `}<span>{a.placeName}</span></h4>
                        <p className="text-xs text-slate-600">{a.placeAddress}</p>
                        {status === 'COMPLETED' && <b className="text-emerald-700">Đã hoàn thành</b>}
                        {status === 'SKIPPED' && <b className="text-slate-600">Đã bỏ qua</b>}
                      </div>
                    </div>
                    {note && <p className="whitespace-pre-line text-slate-600">{note}</p>}
                    {alerts.map((msg) => <p className={warning} key={msg}>{msg}</p>)}
                    {canEdit && starting === null && <EditButtons choose={(mode) => edit({ day, item: a, mode })} />}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
        </div>

        {t.scheduledCount > 0 && (
          <div className="order-first min-w-0 xl:sticky xl:top-24 xl:order-last">
            <DayMap row={row} vehicle={vehicle} />
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        {row.editable && <button disabled={starting !== null} className={light}
                                 onClick={() => edit({ day, mode: 'add' })}>Thêm địa điểm</button>}
        {state === 'COMPLETED' && <b className="text-emerald-700">Đã hoàn thành ngày {n}</b>}
        {active && (state === 'NOT_STARTED' || state === 'IN_PROGRESS') && (
          <button className={primary} disabled={starting !== null} onClick={start}>
            <Icon name={locked && state !== 'IN_PROGRESS' ? 'lock' : 'navigation'} />
            {starting === n ? 'Đang mở…' : state === 'IN_PROGRESS' ? `Tiếp tục ngày ${n}` : `Bắt đầu chuyến đi — Ngày ${n}`}
          </button>
        )}
        <Link className={light} to={`${itineraryDayPath(n)}?planId=${trip.planId}`}>Xem chi tiết ngày {n}</Link>
      </footer>
    </section>
  );
}

function PlacePicker({ data, selected, choose }: {
  data: Data;
  selected: PlaceSummary | null;
  choose: (p: PlaceSummary | null) => void;
}) {
  const { trip, plan } = data;
  const codes = plan?.recommendationOptions?.provinceCodes;
  const [options, setOptions] = useState<ReferenceItem[]>([]);
  const [province, setProvince] = useState('');
  const [keyword, setKeyword] = useState('');
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const used = useMemo(() => new Set(trip.days.flatMap((d) => d.activities.map((a) => a.placeId))), [trip]);

  useEffect(() => {
    let live = true;
    referenceApi.provinces().then((list) => {
      if (!live) return;
      const name = trip.destination.trim().toLocaleLowerCase('vi');
      const found = list.filter((p) => codes?.length ? codes.includes(p.code)
        : p.name.trim().toLocaleLowerCase('vi') === name || p.code.toLowerCase() === name);
      setOptions(found);
      if (found.length) setProvince(found[0].code);
      else setError('Không xác định được tỉnh/thành của chuyến đi.');
    }).catch((e) => { if (live) setError(errorMessage(e)); });
    return () => { live = false; };
  }, [codes, trip.destination]);

  useEffect(() => {
    if (!province) return;
    let live = true;
    setLoading(true);
    setError('');
    const timer = window.setTimeout(async () => {
      try {
        const result = new Map<number, PlaceSummary>();
        for (let page = 0; live; page++) {
          const res = await placesApi.list({ province, keyword: keyword.trim(), page, size: 100 });
          const before = result.size;
          for (const p of res.items) result.set(p.id, p);
          if (result.size === before || result.size >= res.total) break;
        }
        if (live) setPlaces([...result.values()].filter((p) => !used.has(p.id)));
      } catch (e) {
        if (live) setError(errorMessage(e));
      } finally {
        if (live) setLoading(false);
      }
    }, 250);
    return () => { live = false; window.clearTimeout(timer); };
  }, [province, keyword, used]);

  return (
    <div className="space-y-2">
      {options.length > 1 && (
        <select className={field} aria-label="Tỉnh/thành" value={province}
                onChange={(e) => { setProvince(e.target.value); choose(null); }}>
          {options.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
        </select>
      )}
      <label className="block font-semibold">Tìm địa điểm trong chuyến đi
        <input className={field} type="search" value={keyword} placeholder="Nhập tên địa điểm…" disabled={!province}
               onChange={(e) => { setKeyword(e.target.value); choose(null); }} />
      </label>
      {error ? <p role="alert" className="text-red-700">{error}</p> : loading ? <p role="status">Đang tìm địa điểm…</p> : (
        <div className="max-h-52 space-y-1 overflow-y-auto">
          {!places.length && <p>Không tìm thấy địa điểm phù hợp.</p>}
          {places.map((p) => (
            <button key={p.id} aria-pressed={selected?.id === p.id} onClick={() => choose(p)}
                    className="flex w-full items-center gap-2 rounded-xl p-2 text-left hover:bg-slate-50 aria-pressed:bg-cyan-50">
              {p.coverUrl ? <img src={p.coverUrl} alt="" loading="lazy" className="h-11 w-11 rounded-lg object-cover" />
                : <Icon name="place" />}
              <span className="flex-1"><b>{p.name}</b><small className="block">{p.address || trip.destination}</small></span>
              <Icon name={selected?.id === p.id ? 'check_circle' : 'radio_button_unchecked'} />
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-slate-600">Đã ẩn các địa điểm có trong lịch trình.</p>
      {selected && <b className="text-cyan-800">Đã chọn {selected.name}</b>}
    </div>
  );
}

function Editor({ target, data, rows, close, saved }: {
  target: Target;
  data: Data;
  rows: Row[];
  close: () => void;
  saved: (swapped: boolean) => void;
}) {
  const { day } = target;
  const { trip } = data;
  const item = target.mode === 'add' ? null : target.item;
  const [mode, setMode] = useState<Target['mode']>(target.mode);
  const [[start, end], setTime] = useState(() => item
    ? [item.startTime?.slice(0, 5) ?? '', item.endTime?.slice(0, 5) ?? ''] : nextSlot(day));
  const [place, setPlace] = useState<PlaceSummary | null>(null);
  const [swapId, setSwapId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const picking = mode === 'add' || mode === 'replace';
  const title = item ? 'Chỉnh sửa hoạt động' : `Thêm địa điểm vào Ngày ${day.dayNumber}`;
  const options = rows.flatMap((r) => r.stops.filter((s) => s.canEdit && s.a.itemId !== item?.itemId)
    .map((s) => ({ day: r.day, a: s.a })));
  const swap = options.find((s) => String(s.a.itemId) === swapId);
  const invalid = (picking && !place) || (mode === 'swap' && !swap);
  const overlap = day.activities.find((a) => a.itemId !== item?.itemId && a.status === 'PLANNED' &&
    timed(a) && seconds(start) < seconds(a.endTime) && seconds(end) > seconds(a.startTime));

  async function save() {
    if (lock.current || invalid) return;
    if (mode !== 'swap' && !(seconds(start) < seconds(end))) {
      setError('Hãy chọn đủ hai mốc giờ. Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    lock.current = true;
    setSaving(true);
    setError('');
    const times = { startTime: start + ':00', endTime: end + ':00' };
    try {
      if (item) {
        const change = mode === 'swap' && swap ? { swapWithItemId: swap.a.itemId }
          : { ...times, ...(mode === 'replace' && place ? { placeId: place.id } : {}) };
        await clientRequest<void>(`/travel-plans/${trip.planId}/itineraries/active/edit-activity`, {
          method: 'PUT', timeoutMs: 60_000,
          body: { itineraryId: trip.itineraryId, itemId: item.itemId, ...change },
        });
      } else if (place) {
        await tripFlowApi.addItem(day.dayId, { placeId: place.id, ...times });
      }
      saved(mode === 'swap');
    } catch (e) {
      lock.current = false;
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <Dialog label={title} onClose={() => { if (!lock.current) close(); }} className="max-w-xl">
      <fieldset disabled={saving} className="min-w-0 space-y-4 p-5 text-sm text-slate-800">
        <header>
          <button className={light + ' float-right'} aria-label="Đóng" onClick={close}><Icon name="close" /></button>
          <p>Ngày {day.dayNumber} · {date(day.visitDate)} · {trip.destination}</p>
          <h2 className="text-lg font-bold">{title}</h2>
          {item && <p>{item.placeName} · {slot(item)}</p>}
        </header>
        {item && mode !== 'add' && <EditButtons selected={mode} choose={(m) => {
          if (m !== mode) { setMode(m); setPlace(null); setSwapId(''); setError(''); }
        }} />}
        {picking && <PlacePicker data={data} selected={place} choose={(p) => { setPlace(p); setError(''); }} />}
        {mode === 'swap' && item ? (
          <div className="space-y-3">
            <label>Chọn địa điểm muốn đổi vị trí
              <select className={field} value={swapId} onChange={(e) => { setSwapId(e.target.value); setError(''); }}>
                <option value="">Chọn ngày và địa điểm…</option>
                {options.map((o) => (
                  <option key={o.a.itemId} value={o.a.itemId}>Ngày {o.day.dayNumber} · {slot(o.a)} · {o.a.placeName}</option>
                ))}
              </select>
            </label>
            {!options.length && <p>Không có hoạt động khác có thể hoán đổi.</p>}
            {swap && (
              <div className="rounded-xl bg-cyan-50 p-3">
                <b>Vị trí sau khi hoán đổi</b>
                <p>Ngày {day.dayNumber} · {slot(item)} · {swap.a.placeName}</p>
                <p>Ngày {swap.day.dayNumber} · {slot(swap.a)} · {item.placeName}</p>
                {(!timed(item) || !timed(swap.a)) && <p className="text-amber-900">
                  Điểm chuyển vào vị trí chưa có giờ sẽ chờ xếp giờ.
                </p>}
              </div>
            )}
            <p>Hai địa điểm đổi vị trí và giữ khung giờ của từng vị trí. Hãy kiểm tra giờ mở cửa và thời gian di chuyển.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label>Giờ bắt đầu<input className={field} type="time" value={start}
                                       onChange={(e) => { setTime([e.target.value, end]); setError(''); }} /></label>
              <label>Giờ kết thúc<input className={field} type="time" value={end}
                                        onChange={(e) => { setTime([start, e.target.value]); setError(''); }} /></label>
            </div>
            {overlap && start < end && <p className={warning}>Trùng giờ với {overlap.placeName} · {slot(overlap)}.</p>}
          </>
        )}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <footer className="flex justify-end gap-2">
          <button className={light} onClick={close}>Hủy</button>
          <button className={primary} disabled={saving || invalid} onClick={() => void save()}>
            {saving ? 'Đang lưu…' : item ? 'Lưu thay đổi' : `Thêm vào Ngày ${day.dayNumber}`}
          </button>
        </footer>
      </fieldset>
    </Dialog>
  );
}

function Budget({ trip }: { trip: Overview }) {
  const { totalEstimatedCost: total, budget, currency } = trip;
  const diff = budget == null || total == null ? null : budget - total;
  const pct = budget != null && budget > 0 && total != null ? Math.round(total * 100 / budget) : null;
  return (
    <section className={card + ' space-y-2'}>
      <h3 className="font-bold">Ngân sách chuyến đi</h3>
      <p>Tổng chi phí dự kiến</p>
      <p className="text-xl font-bold text-cyan-800">{money(total, currency)}</p>
      <p>Ngân sách kế hoạch · {money(budget, currency)}</p>
      {pct != null && <>
        <progress className="w-full accent-cyan-700" aria-label="Tỷ lệ ngân sách dự kiến" max={100} value={Math.min(100, pct)} />
        <p>{pct}% ngân sách dự kiến</p>
      </>}
      {diff != null && <b className={diff < 0 ? 'text-red-700' : 'text-emerald-700'}>
        {diff < 0 ? 'Vượt ngân sách dự kiến' : 'Còn lại so với ngân sách'} · {money(Math.abs(diff), currency)}
      </b>}
      <p className="text-xs leading-5 text-slate-600">Ước tính có thể chưa bao gồm lưu trú, ăn uống, đi lại và dịch vụ chưa có giá.</p>
    </section>
  );
}

function Feedback({ planId, completed }: { planId: number; completed: boolean }) {
  const { user } = useClientAuth();
  const [feedback, setFeedback] = useState<TripFeedbackResponse | null>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    let live = true;
    let timer: number | undefined;
    tripFlowApi.feedback(planId)
      .catch((e) => e instanceof ClientApiError && e.status === 404 ? null : undefined)
      .then((result) => {
        if (!live || result === undefined) return;
        setFeedback(result);
        if (completed && !result) timer = window.setTimeout(() => setShow(true), 1000);
      });
    return () => { live = false; window.clearTimeout(timer); };
  }, [planId, completed]);

  return (
    <>
      {feedback && <section className={card}>
        <h3 className="font-bold">Đánh giá của bạn</h3>
        <div className="my-2 flex flex-wrap items-center gap-2">
          <Avatar url={user?.avatarUrl} size={36} iconSize={21} />
          <b>{user?.name ?? 'Bạn'}</b>
          <span className="text-amber-600" aria-label={`${feedback.rating} sao`}>
            {[1, 2, 3, 4, 5].map((i) => <Icon key={i} name="star" filled={i <= feedback.rating} />)}
          </span>
        </div>
        <p className="whitespace-pre-line">{feedback.comment}</p>
      </section>}
      {show && <TripFeedbackModal planId={planId} onClose={() => setShow(false)} onSubmitted={setFeedback} />}
    </>
  );
}

function TripView({ data, selectedUrl, reload, saved }: {
  data: Data;
  selectedUrl: string;
  reload: (saved?: Saved) => void;
  saved?: Saved;
}) {
  const { trip, plan } = data;
  const { planId, itineraryId, currency } = trip;
  const savedDay = saved?.itineraryId === itineraryId ? saved.day : undefined;
  const navigate = useNavigate();
  const location = useLocation();
  const [notice, notify] = useNotice();
  const [target, setTarget] = useState<Target | null>(null);
  const [confirm, setConfirm] = useState<{ n: number; text: string } | null>(null);
  const [starting, setStarting] = useState<number | null>(null);
  const [forecasts, setForecasts] = useState<Forecasts>(new Map());
  const startingRef = useRef(false);
  const mounted = useRef(false);
  const [generated] = useState(() => {
    const s = location.state;
    return !savedDay && s?.planId === planId && s.itineraryId === itineraryId ? messages(s.generationWarnings) : [];
  });
  const schedule = useMemo(() => buildSchedule(data, generated), [data, generated]);
  const { rows, complete, active } = schedule;
  const after = travelTotal(rows);
  const options = plan?.recommendationOptions;
  const modes = options?.transports?.length ? options.transports : options?.transport ? [options.transport] : [];
  const mode = modes.find((m) => m === 'car' || m === 'motorbike') ?? modes[0] ?? 'car';
  const vehicle: GoongVehicle | null = !plan ? null : mode === 'motorbike' ? 'bike' : mode === 'car' ? 'car' : null;

  useEffect(() => {
    if (location.state?.generationWarnings == null) return;
    const { generationWarnings: _warnings, ...rest } = location.state;
    navigate(location.pathname + location.search + location.hash, { replace: true, state: rest });
  }, [location, navigate]);

  useEffect(() => {
    mounted.current = true;
    let live = true;
    weatherApi.forItinerary(itineraryId).then((res) => {
      if (live) setForecasts(new Map(res.places.map((p) => [p.placeId, p])));
    }).catch(() => { /* Vẫn xem được lịch khi thiếu dự báo. */ });
    return () => { live = false; mounted.current = false; };
  }, [itineraryId]);

  useEffect(() => {
    if (savedDay) jump(`saved-day-${savedDay}`);
  }, [savedDay]);

  const mapPath = (n: number) => `${liveMapPath(n)}?planId=${planId}`;
  async function begin(n: number) {
    if (!active || startingRef.current) return;
    startingRef.current = true;
    setStarting(n);
    try {
      const result = await tripFlowApi.startTripDay(planId, n);
      if (!mounted.current) return;
      if (result.planId !== planId || result.itineraryId !== itineraryId) {
        reload();
        return;
      }
      await navigate(mapPath(n));
    } catch (e) {
      if (mounted.current) {
        startingRef.current = false;
        setStarting(null);
        notify(errorMessage(e));
      }
    }
  }

  function requestStart(row: Row, previous?: Row) {
    const { day, state, travel } = row;
    const n = day.dayNumber;
    if (state === 'IN_PROGRESS') return void navigate(mapPath(n));
    if (previous) return notify(`Bạn cần hoàn thành Ngày ${previous.day.dayNumber} trước.`);
    const parts: string[] = [];
    if (day.visitDate > today()) {
      parts.push(n === 1
        ? `Nếu bắt đầu sớm, ngày đi sẽ chuyển từ ${date(day.visitDate)} sang ${date(today())}, kết thúc ngày ${date(today(rows.length - 1))}.`
        : `Ngày ${n} dự kiến vào ${date(day.visitDate)}. Bạn đang bắt đầu sớm.`);
    }
    if (!travel.scheduledCount) parts.push('Ngày này chưa có điểm nào để dẫn đường.');
    if (travel.unscheduledCount) parts.push(`${travel.unscheduledCount} điểm chưa có giờ sẽ hiển thị là đã bỏ qua.`);
    if (parts.length) {
      parts.push('Sau khi bắt đầu, bạn sẽ không thể chỉnh sửa ngày này.');
      setConfirm({ n, text: parts.join(' ') });
    } else void begin(n);
  }

  const all = rows.flatMap((r) => r.day.activities);
  const highlights = [...new Map(all.filter((a) => a.imageUrl).map((a) =>
    [a.placeId, { id: a.placeId, name: a.placeName, imageUrl: a.imageUrl ?? '' }])).values()].slice(0, 5);
  const stats = [
    ['calendar_month', 'Thời lượng', `${rows.length} ngày`],
    ['place', 'Hoạt động', `${rows.reduce((n, r) => n + r.travel.scheduledCount, 0)} đã xếp giờ`],
    ['account_balance_wallet', 'Chi phí dự kiến', money(trip.totalEstimatedCost, currency)],
    ['savings', 'Ngân sách', money(trip.budget, currency)],
  ];

  return (
    <div className="space-y-5 break-words text-sm leading-6 text-slate-800">
      <section className="overflow-hidden rounded-3xl bg-cyan-700 p-5 text-white">
        <p className="text-xs font-semibold tracking-wide">{plan && statuses[plan.status] + ' · '}Phiên bản {trip.versionNumber}</p>
        <h2 className="my-2 text-2xl font-extrabold">{trip.itineraryTitle || trip.planTitle}</h2>
        <p>{trip.destination} · {date(trip.startDate)} – {date(trip.endDate)}</p>
        {trip.itineraryNotes && <p className="mt-2 whitespace-pre-line">{trip.itineraryNotes}</p>}
        {highlights.length > 0 && <PlaceHighlightList items={highlights} className="mt-5" />}
      </section>
      <Warnings schedule={schedule} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([icon, label, value]) => (
          <div key={label} className={card}>
            <p className="flex items-center gap-2 text-xs text-cyan-800"><Icon name={icon} />{label}</p>
            <p className="mt-1 font-bold sm:text-lg">{value}</p>
          </div>
        ))}
      </div>
      {!complete && <div className={warning}>
        Chưa xác nhận được tiến độ của phiên bản lịch này. Hãy tải lại trước khi chỉnh sửa hoặc bắt đầu ngày.{' '}
        <button className={light} onClick={() => reload()}>Thử tải lại</button>
      </div>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold">Lịch trình từng ngày</h2>
            <Link to={selectedUrl} className={light}>Địa điểm đã chọn</Link>
          </div>
          <nav aria-label="Đi nhanh tới ngày" className="flex gap-2 overflow-x-auto lg:hidden">
            {rows.map(({ day, flagged }) => (
              <button key={day.dayId} className={light + ' shrink-0'} onClick={() => jump(`itinerary-day-${day.dayId}`)}>
                Ngày {day.dayNumber} {flagged && <Icon name="warning" />}
              </button>
            ))}
          </nav>
          {!rows.length && <p className={card}>Lịch trình chưa có ngày hoặc hoạt động nào.</p>}
          {rows.map((row, i) => {
            const { dayId, dayNumber } = row.day;
            const previous = rows.slice(0, i).find((r) => r.state !== 'COMPLETED');
            return (
              <div key={dayId} className="space-y-2">
                {savedDay === dayNumber && (
                  <div role="status" tabIndex={-1} id={`saved-day-${dayNumber}`} className={card + ' scroll-mt-24'}>
                    <b className="text-emerald-700">Đã lưu thay đổi lịch trình.</b>
                    {saved?.before != null && after != null && (
                      <p className={after > saved.before ? 'text-amber-800' : 'text-cyan-800'}>
                        Di chuyển giữa các điểm trong cả chuyến trước và sau hoán đổi · {duration(saved.before)} → {duration(after)}
                      </p>
                    )}
                    {schedule.areas.size > 0 && <button className="text-amber-900 underline" onClick={() => jump('itinerary-warnings')}>
                      Vẫn còn chặng xa lặp lại giữa các khu vực. Xem cảnh báo
                    </button>}
                  </div>
                )}
                <DayCard row={row} trip={trip} vehicle={vehicle} forecasts={forecasts} edit={setTarget}
                         active={active} locked={!!previous} starting={starting} start={() => requestStart(row, previous)} />
              </div>
            );
          })}
        </div>
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20">
          <Budget trip={trip} />
          <nav aria-label="Danh sách ngày" className={card + ' hidden lg:block'}>
            <h3 className="font-bold">Các ngày trong chuyến đi</h3>
            <div className="max-h-64 overflow-y-auto">
              {rows.map(({ day, travel, flagged }) => (
                <button key={day.dayId} onClick={() => jump(`itinerary-day-${day.dayId}`)}
                        className="mt-1 flex w-full items-center justify-between rounded-xl p-2 text-left hover:bg-cyan-50">
                  <span><b>Ngày {day.dayNumber} · {date(day.visitDate)}</b>
                    <small className="block">{travel.scheduledCount} đã xếp giờ · {travel.unscheduledCount} chờ</small>
                  </span>
                  <Icon name={flagged ? 'warning' : 'chevron_right'} className={flagged ? 'text-amber-700' : 'text-cyan-800'} />
                </button>
              ))}
            </div>
          </nav>
          <p className="text-xs leading-5 text-slate-600">
            Thời gian đi lại là ước tính giữa các điểm đã xếp giờ, chưa gồm chặng từ nơi xuất phát.
            Bạn có thể chỉnh sửa các ngày chưa bắt đầu khi chuyến đi còn hiệu lực.
          </p>
        </aside>
      </div>
      <Feedback planId={planId} completed={plan?.status === 'COMPLETED'} />
      {target && <Editor target={target} data={data} rows={rows} close={() => setTarget(null)}
                         saved={(swapped) => reload({ day: target.day.dayNumber, itineraryId, before: swapped ? after : null })} />}
      {confirm && <ConfirmDialog title={`Bắt đầu ngày ${confirm.n}?`} message={confirm.text}
                                 confirmLabel="Bắt đầu ngay" onConfirm={() => void begin(confirm.n)} onClose={() => setConfirm(null)} />}
      <NoticeToast message={notice} />
    </div>
  );
}

function OverviewLoader({ planId }: { planId: number }) {
  const valid = Number.isSafeInteger(planId) && planId > 0;
  const selectedUrl = valid ? `${CLIENT_ROUTES.TRIP_PLAN_SELECTED}?planId=${planId}` : CLIENT_ROUTES.TRIP_PLAN;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);
  const [revision, setRevision] = useState(0);
  const [saved, setSaved] = useState<Saved>();

  function reload(change?: Saved) {
    setData(null);
    setError('');
    setMissing(false);
    if (change) setSaved(change);
    setRevision((v) => v + 1);
  }

  useEffect(() => {
    if (!valid) return;
    let live = true;
    Promise.all([
      tripFlowApi.overview(planId),
      tripFlowApi.plan(planId).catch(() => null),
      tripFlowApi.tripProgress(planId).catch(() => null),
    ]).then(([trip, plan, progress]) => {
      if (!live) return;
      if (trip.planId !== planId || !Array.isArray(trip.days)) {
        throw new Error('Không tải được đúng lịch trình của kế hoạch đã chọn.');
      }
      setData({ trip, plan: plan?.planId === planId ? plan : null, progress });
    }).catch((e) => {
      if (!live) return;
      setMissing(e instanceof ClientApiError && e.status === 404);
      setError(errorMessage(e));
    });
    return () => { live = false; };
  }, [valid, planId, revision]);

  return (
    <div className="pb-28 md:pb-8">
      <PageBar title="Lịch trình" subtitle={data?.trip.destination} backTo={selectedUrl}
               actions={<Link to={CLIENT_ROUTES.TRIPS} className={light}>Chuyến đi của tôi</Link>} />
      {!valid || error ? (
        <section className={card + ' space-y-3 text-center'}>
          <h2 className="font-bold">{missing ? 'Chưa tìm thấy lịch trình đã tạo' : 'Không thể tải lịch trình'}</h2>
          <p role="alert">{!valid ? 'Thiếu mã kế hoạch hợp lệ. Hãy mở lịch trình từ chuyến đi của bạn.'
            : missing ? 'Hãy kiểm tra địa điểm đã chọn và tạo lịch trình.' : error}</p>
          {saved && <p>Thay đổi đã được lưu. Hãy tải lại để xem lịch mới.</p>}
          {valid && <button className={light} onClick={() => reload()}>Thử tải lại</button>}
          <Link className={primary} to={selectedUrl}>{valid ? 'Xem địa điểm đã chọn' : 'Tạo kế hoạch'}</Link>
        </section>
      ) : data ? (
        <TripView data={data} selectedUrl={selectedUrl} reload={reload} saved={saved} />
      ) : <p role="status" className={card}>Đang tải lịch trình…</p>}
    </div>
  );
}

export default function ItineraryOverviewPage() {
  const [params] = useSearchParams();
  const raw = params.get('planId') ?? '';
  const planId = /^\d+$/.test(raw) ? Number(raw) : 0;
  return <OverviewLoader key={planId} planId={planId} />;
}