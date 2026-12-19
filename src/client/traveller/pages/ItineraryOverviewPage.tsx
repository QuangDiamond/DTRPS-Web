import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { Icon } from '@/shared/components';

import {
  ClientApiError,
  clientRequest,
  errorMessage,
} from '@/client/api/http';

import {
  tripFlowApi,
  type GoongVehicle,
  type ItineraryActivity as Activity,
  type ItineraryOverview as Overview,
  type ItineraryOverviewDay as Day,
  type PlanStatus,
  type TripFeedbackResponse,
  type TripProgressResponse,
  type TravelPlanResponse,
} from '@/client/api/tripFlowApi';

import { placesApi } from '@/client/api/placesApi';
import { referenceApi } from '@/client/api/referenceApi';

import type {
  PlaceSummary,
  ReferenceItem,
} from '@/client/api/types';

import {
  weatherApi,
  type WeatherResponse,
} from '@/client/api/weatherApi';

import { weatherIconName } from '@/client/weather/weatherIcons';

import {
  CLIENT_ROUTES,
  itineraryDayPath,
  liveMapPath,
} from '@/client/routePaths';

import { useClientAuth } from '@/client/auth/clientAuthContext';

import {
  useGpsTracker,
  type GpsTracker,
} from '@/client/traveller/navigation/useGpsTracker';

import {
  FAR_TRAVEL_MINUTES,
  DAILY_TRAVEL_WARNING,
  getDayTravel,
  hasTimeSlot,
} from '@/client/traveller/dayTravel';

import DailyItineraryMap from '@/client/traveller/components/DailyItineraryMap';
import Avatar from '@/client/traveller/components/Avatar';
import PlaceHighlightList from '@/client/traveller/components/PlaceHighlightList';
import TripFeedbackModal from '@/client/traveller/components/TripFeedbackModal';

import PageBar from '@/client/ui/PageBar';

import {
  ConfirmDialog,
  Dialog,
  NoticeToast,
} from '@/client/ui/Overlay';

import { useNotice } from '@/client/ui/useNotice';

// ======================================================
// GIAO DIỆN DÙNG CHUNG
// ======================================================

const card =
  'min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5';

const button =
  'inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-50';

const primary =
  button + ' bg-cyan-700 text-white hover:bg-cyan-800';

const light =
  button + ' bg-cyan-50 text-cyan-800 hover:bg-cyan-100';

const field =
  'mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white p-2.5 text-sm';

const warning =
  'rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950';

const statuses: Record<PlanStatus, string> = {
  DRAFT: 'Bản nháp',
  PLANNED: 'Đã lên kế hoạch',
  IN_PROGRESS: 'Đang diễn ra',
  COMPLETED: 'Đã hoàn thành',
  CANCELLED: 'Đã hủy',
};

const actions = [
  {
    mode: 'time',
    icon: 'schedule',
    label: 'Đổi giờ',
  },
  {
    mode: 'replace',
    icon: 'edit_location_alt',
    label: 'Thay địa điểm',
  },
  {
    mode: 'swap',
    icon: 'swap_horiz',
    label: 'Hoán đổi',
  },
] as const;

type Mode = (typeof actions)[number]['mode'];

type Target =
  | {
  day: Day;
  mode: 'add';
}
  | {
  day: Day;
  mode: Mode;
  item: Activity;
};

type Data = {
  trip: Overview;
  plan: TravelPlanResponse | null;
  progress: TripProgressResponse | null;
};

// ======================================================
// ĐỊNH DẠNG DỮ LIỆU
// ======================================================

function money(
  n: number | null | undefined,
  currency: string,
) {
  return n == null
    ? 'Chưa ước tính'
    : n.toLocaleString('vi-VN') + ' ' + currency;
}

function date(value: string) {
  return (
    value?.split('-').reverse().join('/') ||
    'Chưa cập nhật'
  );
}

function localDate(offset = 0) {
  const d = new Date();

  d.setDate(d.getDate() + offset);

  return [
    d.getFullYear(),
    d.getMonth() + 1,
    d.getDate(),
  ]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');
}

function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  return h
    ? `${h} giờ${m ? ' ' + m + ' phút' : ''}`
    : `${m} phút`;
}

function distance(m: number | null | undefined) {
  if (m == null || m < 0) {
    return '';
  }

  return m < 1000
    ? ` · ${Math.round(m)} m`
    : ` · ${(m / 1000).toLocaleString('vi-VN', {
      maximumFractionDigits: 1,
    })} km`;
}

function slot(a: Activity) {
  return hasTimeSlot(a)
    ? `${a.startTime?.slice(0, 5)} – ${a.endTime?.slice(0, 5)}`
    : 'Chưa có khung giờ phù hợp';
}

// Gợi ý khung giờ khi thêm địa điểm mới.
function nextSlot(day: Day) {
  const ends = getDayTravel(day)
    .scheduled.map((a) => {
      const [h, m] = (a.endTime ?? '')
        .split(':')
        .map(Number);

      return h * 60 + m;
    })
    .filter(Number.isFinite);

  const start = ends.length
    ? Math.max(...ends) + 30
    : 540;

  const hhmm = (n: number) =>
    new Date(n * 60000)
      .toISOString()
      .slice(11, 16);

  return start >= 1410
    ? ['', '']
    : [
      hhmm(start),
      hhmm(Math.min(start + 120, 1410)),
    ];
}

// Cuộn đến đúng ngày trong lịch trình.
function goToDay(day: Day) {
  const section = document.getElementById(
    `itinerary-day-${day.dayId}`,
  );

  section?.focus({
    preventScroll: true,
  });

  section?.scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  });
}

// ======================================================
// XỬ LÝ CẢNH BÁO VÀ GHI CHÚ
// ======================================================

const marker = /^\s*\[Cảnh báo lịch trình\]\s*/i;

function messages(input: unknown) {
  const lines = Array.isArray(input)
    ? input
    : [input];

  return [
    ...new Set(
      lines
        .flatMap((v) =>
          typeof v === 'string'
            ? v.split(/\r?\n/)
            : [],
        )
        .map((s) =>
          s.replace(marker, '').trim(),
        )
        .filter(Boolean),
    ),
  ];
}

// Tách ghi chú cá nhân khỏi cảnh báo hệ thống.
function readItem(item: Activity) {
  const lines =
    item.notes?.split(/\r?\n/) ?? [];

  const note =
    item.personalNotes === undefined
      ? lines
        .filter((s) => !marker.test(s))
        .join('\n')
        .trim()
      : item.personalNotes;

  const alerts = messages(
    item.warnings ??
    lines.filter((s) => marker.test(s)),
  );

  return {
    item,
    note,
    alerts,
  };
}

// ======================================================
// TỔNG HỢP LỊCH TRÌNH VÀ CẢNH BÁO THEO KHU VỰC
// ======================================================

function buildSchedule({
                         trip,
                         plan,
                         progress,
                       }: Data) {
  const days = [...trip.days].sort(
    (a, b) => a.dayNumber - b.dayNumber,
  );

  // Mỗi cảnh báo khu vực chỉ hiển thị một lần.
  // Một cảnh báo có thể liên quan nhiều ngày.
  const areas = new Map<string, Set<number>>();

  const addArea = (
    message: string,
    numbers: number[],
  ) => {
    const group =
      areas.get(message) ?? new Set<number>();

    for (const n of numbers) {
      group.add(n);
    }

    areas.set(message, group);
  };

  // Ưu tiên cảnh báo đã được Backend tổng hợp.
  for (const area of trip.areaWarnings ?? []) {
    for (const msg of messages(area.message)) {
      addArea(msg, area.dayNumbers ?? []);
    }
  }

  const source = days.map((day) => {
    const alerts = messages(
      day.warnings ?? day.notes,
    );

    const items = [...day.activities]
      .sort((a, b) => a.itemOrder - b.itemOrder)
      .map(readItem);

    // Hỗ trợ cả dữ liệu lịch trình cũ.
    for (const msg of [
      ...alerts,
      ...items.flatMap((a) => a.alerts),
    ]) {
      if (
        areas.has(msg) ||
        /^Lịch (?:ban đầu )?có chặng dài giữa khu vực/i.test(
          msg,
        )
      ) {
        addArea(msg, [day.dayNumber]);
      }
    }

    return {
      day,
      items,
      alerts,
    };
  });

  const validProgress =
    progress &&
    (progress.itineraryId == null ||
      progress.itineraryId === trip.itineraryId);

  const states = new Map(
    (validProgress ? progress.days : []).map(
      (d) => [d.dayNumber, d.status],
    ),
  );

  const active =
    !!plan &&
    !!validProgress &&
    trip.status === 'ACTIVE' &&
    plan.status !== 'COMPLETED' &&
    plan.status !== 'CANCELLED' &&
    progress.status !== 'COMPLETED' &&
    progress.status !== 'CANCELLED';

  const rows = source.map(
    ({ day, items, alerts }) => {
      const travel = getDayTravel(day);

      const state = states.get(
        day.dayNumber,
      );

      // Ngày có liên quan đến cảnh báo
      // di chuyển giữa những khu vực xa nhau.
      const cross = [...areas.values()].some(
        (group) => group.has(day.dayNumber),
      );

      // Không lặp lại cảnh báo khu vực
      // ở từng ngày.
      const local = alerts.filter(
        (msg) => !areas.has(msg),
      );

      const stops = items.map((a) => ({
        ...a,

        alerts: a.alerts.filter(
          (msg) =>
            !areas.has(msg) &&
            !local.includes(msg),
        ),
      }));

      const flagged = !!(
        cross ||
        day.hasWarnings ||
        local.length ||
        stops.some((a) => a.alerts.length) ||
        travel.exceedsDailyTravelLimit ||
        travel.longTravelCount ||
        travel.unknownLegCount ||
        travel.unscheduledCount
      );

      return {
        day,
        state,
        cross,
        local,
        stops,
        flagged,
        travel,

        // Chỉ cho chỉnh sửa ngày chưa bắt đầu.
        editable:
          active && state === 'NOT_STARTED',
      };
    },
  );

  return {
    rows,
    areas,
    active,

    incomplete:
      !plan ||
      !validProgress ||
      rows.some((r) => !r.state),
  };
}

type Schedule = ReturnType<typeof buildSchedule>;

type Row = Schedule['rows'][number];

// ======================================================
// KHỐI CẢNH BÁO TOÀN BỘ CHUYẾN ĐI
// ======================================================

function Warnings({
                    trip,
                    schedule,
                    generated,
                  }: {
  trip: Overview;
  schedule: Schedule;
  generated: string[];
}) {
  const { rows, areas } = schedule;

  const given = new Set([
    ...areas.keys(),

    ...rows.flatMap((r) => [
      ...r.local,
      ...r.stops.flatMap((a) => a.alerts),
    ]),
  ]);

  // Loại bỏ những cảnh báo đã được hiển thị
  // tại ngày hoặc địa điểm.
  const extra = generated.filter((msg) => {
    const content = msg
      .replace(
        /^Ngày\s+\d+\s*(?:[-–]\s*[^:]+)?\s*:\s*/i,
        '',
      )
      .replace(marker, '');

    return (
      !given.has(content) &&
      !given.has(msg)
    );
  });

  const count = Math.max(
    trip.warningDayCount ?? 0,
    rows.filter((r) => r.flagged).length,
  );

  const far = rows.reduce(
    (n, r) =>
      n + r.travel.longTravelCount,
    0,
  );

  const pending = rows.reduce(
    (n, r) =>
      n + r.travel.unscheduledCount,
    0,
  );

  const heavy = rows.filter(
    (r) => r.travel.exceedsDailyTravelLimit,
  ).length;

  const unknown = rows.reduce(
    (n, r) =>
      n + r.travel.unknownLegCount,
    0,
  );

  if (!count && !areas.size && !extra.length) {
    return null;
  }

  return (
    <section
      id="itinerary-warnings"
      tabIndex={-1}
      className={
        warning +
        ' scroll-mt-24 space-y-2 sm:p-5'
      }
      role="status"
    >
      <h2 className="flex items-center gap-2 font-extrabold">
        <Icon name="warning" />

        {areas.size
          ? 'Di chuyển giữa các khu vực xa nhau trong nhiều ngày'
          : 'Lịch trình có một số điểm cần lưu ý'}
      </h2>

      {Array.from(
        areas,
        ([msg, numbers]) => (
          <div
            key={msg}
            className="rounded-xl bg-white/80 p-3"
          >
            <p className="font-semibold">
              {msg}
            </p>

            <div className="mt-2 flex flex-wrap gap-2">
              {rows
                .filter((r) =>
                  numbers.has(r.day.dayNumber),
                )
                .map(({ day }) => (
                  <button
                    key={day.dayId}
                    className={light}
                    onClick={() => goToDay(day)}
                  >
                    Ngày {day.dayNumber}

                    <Icon name="arrow_downward" />
                  </button>
                ))}
            </div>
          </div>
        ),
      )}

      {areas.size > 0 &&
        rows.some(
          (r) => r.cross && r.editable,
        ) && (
          <p>
            Chọn ngày cần xem, sau đó dùng{' '}
            <b>Hoán đổi</b> ở địa điểm muốn chuyển.
          </p>
        )}

      <ul className="list-disc pl-5">
        {count > 0 && (
          <li>
            {count} ngày cần xem lại.
          </li>
        )}

        {far > 0 && (
          <li>
            {far} chặng di chuyển dài hơn{' '}
            {FAR_TRAVEL_MINUTES} phút.
          </li>
        )}

        {heavy > 0 && (
          <li>
            {heavy} ngày có thời gian di chuyển
            trên {duration(DAILY_TRAVEL_WARNING)}.
          </li>
        )}

        {pending > 0 && (
          <li>
            {pending} địa điểm chưa có khung giờ
            phù hợp.
          </li>
        )}

        {unknown > 0 && (
          <li>
            {unknown} chặng chưa xác định được
            thời gian di chuyển.
          </li>
        )}

        {extra.map((msg) => (
          <li key={msg}>{msg}</li>
        ))}
      </ul>
    </section>
  );
}

// ======================================================
// CÁC NÚT CHỈNH SỬA HOẠT ĐỘNG
// ======================================================

function EditButtons({
                       selected,
                       choose,
                     }: {
  selected?: Mode;
  choose: (mode: Mode) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {actions.map((a) => (
        <button
          key={a.mode}
          type="button"
          className={
            selected === a.mode
              ? primary
              : light
          }
          aria-pressed={
            selected
              ? selected === a.mode
              : undefined
          }
          onClick={() => choose(a.mode)}
        >
          <Icon
            name={a.icon}
            className="text-base"
          />

          {a.label}
        </button>
      ))}
    </div>
  );
}

type Forecasts = Map<number, WeatherResponse>;

const temp = (n: number | null) =>
  n == null ? '—' : Math.round(n) + '°';

// ======================================================
// HIỂN THỊ LỊCH TRÌNH TỪNG NGÀY
// ======================================================

function DayCard({
                   row,
                   trip,
                   gps,
                   vehicle,
                   forecasts,
                   edit,
                   start,
                   starting,
                   locked,
                   active,
                 }: {
  row: Row;
  trip: Overview;
  gps: GpsTracker;
  vehicle?: GoongVehicle | null;
  forecasts: Forecasts;
  edit: (target: Target) => void;
  start: () => void;
  starting: number | null;
  locked: boolean;
  active: boolean;
}) {
  const {
    day,
    state,
    travel: t,
    stops,
    local,
    editable,
    cross,
  } = row;

  const {
    dayNumber: n,
    visitDate,
  } = day;

  const title =
    day.title?.trim() || `Ngày ${n}`;

  const daily = stops
    .map(({ item }) =>
      forecasts
        .get(item.placeId)
        ?.daily?.find(
        (d) => d.date === visitDate,
      ),
    )
    .find(Boolean);

  // Thứ tự của những điểm thực sự đã xếp giờ.
  const order = new Map(
    t.scheduled.map((a, i) => [
      a.itemId,
      i + 1,
    ]),
  );

  // Danh sách điểm chưa có khung giờ.
  const pending = new Set(
    t.unscheduled.map((a) => a.itemId),
  );

  const summary =
    t.totalTravelMinutes != null
      ? `Di chuyển dự kiến ${duration(t.totalTravelMinutes)}`
      : t.knownLegCount
        ? `Đã tính ${duration(t.knownTravelMinutes)} cho ${t.knownLegCount}/${t.legCount} chặng`
        : 'Chưa đủ dữ liệu để tính thời gian di chuyển';

  // Tách riêng hoạt động đã xếp giờ và đang chờ.
  const groups = [
    {
      title: '',
      list: stops.filter((s) =>
        order.has(s.item.itemId),
      ),
    },
    {
      title: 'Điểm chờ xếp giờ',
      list: stops.filter((s) =>
        pending.has(s.item.itemId),
      ),
    },
    {
      title: 'Hoạt động khác',
      list: stops.filter(
        (s) =>
          !order.has(s.item.itemId) &&
          !pending.has(s.item.itemId),
      ),
    },
  ];

  return (
    <section
      id={`itinerary-day-${day.dayId}`}
      tabIndex={-1}
      aria-label={`Ngày ${n}`}
      className={
        card +
        ' scroll-mt-24 space-y-4 focus:outline-cyan-600'
      }
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-extrabold text-cyan-900">
            {/^Ngày\s+\d+/i.test(title)
              ? title
              : `Ngày ${n} · ${title}`}
          </h3>

          <p>
            {date(visitDate)} ·{' '}
            {t.scheduledCount} điểm đã xếp giờ
            {t.unscheduledCount > 0 &&
              ` · ${t.unscheduledCount} điểm chờ`}
          </p>

          {t.legCount > 0 && (
            <p className="font-semibold text-cyan-800">
              {summary}

              {distance(
                t.totalTravelDistanceMeters,
              )}
            </p>
          )}

          {daily && (
            <span className="inline-flex items-center gap-1">
              <Icon
                name={weatherIconName(
                  daily.weatherCode,
                )}
                filled
              />

              {temp(daily.temperatureMax)} /{' '}
              {temp(daily.temperatureMin)}
            </span>
          )}
        </div>

        <div>
          Chi phí dự kiến

          <p className="font-bold">
            {money(
              day.estimatedCost,
              trip.currency,
            )}
          </p>
        </div>
      </header>

      {/* Cảnh báo riêng của từng ngày */}

      {row.flagged && (
        <div className={warning}>
          <h4 className="font-bold">
            Lưu ý về lịch trình ngày {n}
          </h4>

          {cross && (
            <button
              className="font-semibold underline"
              onClick={() =>
                document
                  .getElementById(
                    'itinerary-warnings',
                  )
                  ?.focus()
              }
            >
              Xem cảnh báo di chuyển giữa các
              khu vực
            </button>
          )}

          {local.map((msg) => (
            <p key={msg}>{msg}</p>
          ))}

          {t.exceedsDailyTravelLimit &&
            !local.some((m) =>
              /thời gian di chuyển/i.test(m),
            ) && (
              <p>
                Cân nhắc chuyển bớt điểm xa sang
                ngày khác để giảm thời gian đi lại.
              </p>
            )}

          {t.longTravelCount > 0 && (
            <p>
              Có {t.longTravelCount} chặng dài
              hơn {FAR_TRAVEL_MINUTES} phút.
            </p>
          )}

          {t.unknownLegCount > 0 && (
            <p>
              Còn {t.unknownLegCount} chặng
              chưa tính được thời gian.
            </p>
          )}

          {t.unscheduledCount > 0 && (
            <p>
              Tuyến trên bản đồ chỉ gồm những
              điểm đã xếp giờ.

              {editable &&
                ' Chọn Đổi giờ để xếp giờ cho điểm đang chờ.'}
            </p>
          )}

          {!local.length &&
            !cross &&
            stops.some(
              (a) => a.alerts.length,
            ) && (
              <p>
                Xem lưu ý tại từng hoạt động bên
                dưới.
              </p>
            )}
        </div>
      )}

      {!stops.length && (
        <p className="py-6 text-center">
          Chưa có hoạt động
        </p>
      )}

      <div
        className={
          t.scheduled.length
            ? 'grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_40%]'
            : ''
        }
      >
        <div className="min-w-0 space-y-4">
          {groups.map(
            ({ title, list }) =>
              list.length > 0 && (
                <div key={title}>
                  {title && (
                    <h4 className="mb-2 font-bold text-amber-900">
                      {title}
                    </h4>
                  )}

                  <ol className="space-y-3">
                    {list.map(
                      ({
                         item: a,
                         note,
                         alerts,
                       }) => {
                        const index = order.get(
                          a.itemId,
                        );

                        const minutes =
                          a.travelTimeMinutes;

                        const far =
                          minutes != null &&
                          minutes >
                          FAR_TRAVEL_MINUTES;

                        const [h, m] = (
                          a.startTime ?? ''
                        )
                          .split(':')
                          .map(Number);

                        const hour =
                          index &&
                          forecasts
                            .get(a.placeId)
                            ?.hourly?.find(
                            (f) =>
                              f.date ===
                              visitDate &&
                              Number(
                                f.time.slice(
                                  0,
                                  2,
                                ),
                              ) ===
                              h +
                              Number(
                                m >= 30,
                              ),
                          );

                        return (
                          <li
                            key={a.itemId}
                            id={`itinerary-activity-${a.itemId}`}
                            className="space-y-2"
                          >
                            {/* Chỉ tính chặng từ
                                điểm thứ hai */}

                            {index != null &&
                              index > 1 && (
                                <p
                                  className={
                                    far
                                      ? 'font-bold text-amber-800'
                                      : 'text-xs text-slate-600'
                                  }
                                >
                                  {far
                                    ? 'Chặng di chuyển dài'
                                    : 'Di chuyển dự kiến'}{' '}
                                  ·{' '}

                                  {minutes ==
                                  null ||
                                  minutes < 0
                                    ? 'Chưa rõ thời gian'
                                    : duration(
                                      minutes,
                                    )}

                                  {distance(
                                    a.travelDistanceMeters,
                                  )}

                                  {a.transportModeName &&
                                    ` · ${a.transportModeName}`}
                                </p>
                              )}

                            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                                <b
                                  className={
                                    hasTimeSlot(
                                      a,
                                    )
                                      ? 'text-cyan-800'
                                      : 'text-amber-800'
                                  }
                                >
                                  {slot(a)}
                                </b>

                                {hour && (
                                  <span className="inline-flex items-center gap-1">
                                    <Icon
                                      name={weatherIconName(
                                        hour.weatherCode,
                                      )}
                                      filled
                                    />

                                    {temp(
                                      hour.temperature,
                                    )}
                                  </span>
                                )}

                                <span>
                                  {money(
                                    a.estimatedCost,
                                    trip.currency,
                                  )}
                                </span>
                              </div>

                              <div className="flex items-center gap-3">
                                {a.imageUrl ? (
                                  <img
                                    loading="lazy"
                                    src={
                                      a.imageUrl
                                    }
                                    alt=""
                                    className="h-14 w-14 rounded-xl object-cover"
                                  />
                                ) : (
                                  <Icon
                                    name="place"
                                    className="text-2xl text-cyan-700"
                                  />
                                )}

                                <div className="min-w-0">
                                  <h4 className="font-bold">
                                    {index &&
                                      `${index}. `}

                                    <span>
                                      {a.placeName}
                                    </span>
                                  </h4>

                                  <p className="text-xs text-slate-600">
                                    {
                                      a.placeAddress
                                    }
                                  </p>
                                </div>
                              </div>

                              {/* Ghi chú cá nhân */}

                              {note && (
                                <p className="whitespace-pre-line break-words text-slate-600">
                                  {note}
                                </p>
                              )}

                              {/* Cảnh báo hoạt động */}

                              {alerts.map(
                                (msg) => (
                                  <p
                                    key={msg}
                                    className={
                                      warning
                                    }
                                  >
                                    {msg}
                                  </p>
                                ),
                              )}

                              {editable &&
                                a.status ===
                                'PLANNED' && (
                                  <EditButtons
                                    choose={(
                                      mode,
                                    ) =>
                                      edit({
                                        day,
                                        item: a,
                                        mode,
                                      })
                                    }
                                  />
                                )}
                            </div>
                          </li>
                        );
                      },
                    )}
                  </ol>
                </div>
              ),
          )}
        </div>

        {/* Bản đồ chỉ nhận những điểm đã xếp giờ */}

        {t.scheduled.length > 0 && (
          <div className="order-first min-w-0 xl:sticky xl:top-24 xl:order-last">
            <DailyItineraryMap
              dayNumber={n}
              activities={t.scheduled}
              vehicle={vehicle}
              gps={gps}
            />
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        {editable && (
          <button
            className={light}
            onClick={() =>
              edit({
                day,
                mode: 'add',
              })
            }
          >
            Thêm địa điểm
          </button>
        )}

        {state === 'COMPLETED' && (
          <span className="font-semibold text-emerald-700">
            Đã hoàn thành ngày {n}
          </span>
        )}

        {active &&
          (state === 'NOT_STARTED' ||
            state === 'IN_PROGRESS') && (
            <button
              className={primary}
              disabled={starting !== null}
              onClick={start}
            >
              <Icon
                name={
                  locked &&
                  state !== 'IN_PROGRESS'
                    ? 'lock'
                    : 'navigation'
                }
              />

              {starting === n
                ? 'Đang mở...'
                : state === 'IN_PROGRESS'
                  ? `Tiếp tục ngày ${n}`
                  : `Bắt đầu chuyến đi — Ngày ${n}`}
            </button>
          )}

        <Link
          className={light}
          to={`${itineraryDayPath(n)}?planId=${trip.planId}`}
        >
          Xem chi tiết ngày {n}
        </Link>
      </footer>
    </section>
  );
}

// ======================================================
// TÌM KIẾM ĐỊA ĐIỂM KHI THÊM HOẶC THAY THẾ
// ======================================================

function PlacePicker({
                       trip,
                       codes,
                       selected,
                       choose,
                     }: {
  trip: Overview;
  codes?: string[];
  selected: PlaceSummary | null;
  choose: (p: PlaceSummary | null) => void;
}) {
  const [options, setOptions] =
    useState<ReferenceItem[]>([]);

  const [province, setProvince] = useState('');

  const [keyword, setKeyword] = useState('');

  const [places, setPlaces] =
    useState<PlaceSummary[]>([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  // Không cho chọn lại những địa điểm
  // đã tồn tại trong lịch trình.
  const used = useMemo(
    () =>
      new Set(
        trip.days.flatMap((d) =>
          d.activities.map((a) => a.placeId),
        ),
      ),
    [trip],
  );

  useEffect(() => {
    let live = true;

    referenceApi
      .provinces()
      .then((list) => {
        if (!live) return;

        const name = trip.destination
          .trim()
          .toLocaleLowerCase('vi');

        const found = list.filter((p) =>
          codes?.length
            ? codes.includes(p.code)
            : p.name
              .trim()
              .toLocaleLowerCase('vi') ===
            name ||
            p.code.toLowerCase() === name,
        );

        setOptions(found);

        if (found.length) {
          setProvince(found[0].code);
        } else {
          setError(
            'Không xác định được tỉnh/thành của chuyến đi.',
          );
        }
      })
      .catch((e) => {
        if (live) {
          setError(errorMessage(e));
        }
      });

    return () => {
      live = false;
    };
  }, [codes, trip.destination]);

  useEffect(() => {
    if (!province) return;

    let live = true;

    setLoading(true);
    setError('');

    const timer = window.setTimeout(
      async () => {
        try {
          const result = new Map<
            number,
            PlaceSummary
          >();

          for (let page = 0; live; page++) {
            const res = await placesApi.list({
              province,
              keyword: keyword.trim(),
              page,
              size: 100,
            });

            const before = result.size;

            for (const p of res.items) {
              result.set(p.id, p);
            }

            if (
              result.size === before ||
              result.size >= res.total
            ) {
              break;
            }
          }

          if (live) {
            setPlaces(
              [...result.values()].filter(
                (p) => !used.has(p.id),
              ),
            );
          }
        } catch (e) {
          if (live) {
            setError(errorMessage(e));
          }
        } finally {
          if (live) {
            setLoading(false);
          }
        }
      },
      250,
    );

    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [province, keyword, used]);

  return (
    <div className="space-y-2">
      {options.length > 1 && (
        <select
          className={field}
          aria-label="Tỉnh/thành"
          value={province}
          onChange={(e) => {
            setProvince(e.target.value);
            choose(null);
          }}
        >
          {options.map((p) => (
            <option
              key={p.code}
              value={p.code}
            >
              {p.name}
            </option>
          ))}
        </select>
      )}

      <label className="block font-semibold">
        Tìm địa điểm trong chuyến đi

        <input
          className={field}
          type="search"
          value={keyword}
          placeholder="Nhập tên địa điểm..."
          disabled={!province}
          onChange={(e) => {
            setKeyword(e.target.value);
            choose(null);
          }}
        />
      </label>

      {error ? (
        <p
          role="alert"
          className="text-red-700"
        >
          {error}
        </p>
      ) : loading ? (
        <p role="status">
          Đang tìm địa điểm...
        </p>
      ) : (
        <div className="max-h-52 space-y-1 overflow-y-auto">
          {!places.length && (
            <p>
              Không tìm thấy địa điểm phù hợp.
            </p>
          )}

          {places.map((p) => (
            <button
              type="button"
              key={p.id}
              aria-pressed={selected?.id === p.id}
              onClick={() => choose(p)}
              className="flex w-full items-center gap-2 rounded-xl p-2 text-left hover:bg-slate-50 aria-pressed:bg-cyan-50"
            >
              {p.coverUrl ? (
                <img
                  src={p.coverUrl}
                  alt=""
                  loading="lazy"
                  className="h-11 w-11 rounded-lg object-cover"
                />
              ) : (
                <Icon name="place" />
              )}

              <span className="flex-1">
                <b>{p.name}</b>

                <small className="block">
                  {p.address || trip.destination}
                </small>
              </span>

              <Icon
                name={
                  selected?.id === p.id
                    ? 'check_circle'
                    : 'radio_button_unchecked'
                }
              />
            </button>
          ))}
        </div>
      )}

      <p className="text-xs text-slate-600">
        Đã ẩn các địa điểm có trong lịch trình.
      </p>

      {selected && (
        <p className="font-bold text-cyan-800">
          Đã chọn {selected.name}
        </p>
      )}
    </div>
  );
}

// ======================================================
// MODAL THÊM VÀ CHỈNH SỬA ĐỊA ĐIỂM
// ======================================================

function Editor({
                  target,
                  data,
                  rows,
                  close,
                  saved,
                }: {
  target: Target;
  data: Data;
  rows: Row[];
  close: () => void;
  saved: () => void;
}) {
  const { day } = target;

  const { trip, plan } = data;

  const item =
    target.mode === 'add'
      ? null
      : target.item;

  const [mode, setMode] =
    useState<Target['mode']>(target.mode);

  const [[start, end], setTime] = useState(
    () =>
      item
        ? [
          item.startTime?.slice(0, 5) ?? '',
          item.endTime?.slice(0, 5) ?? '',
        ]
        : nextSlot(day),
  );

  const [place, setPlace] =
    useState<PlaceSummary | null>(null);

  const [swapId, setSwapId] = useState('');

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');

  const picking =
    mode === 'add' || mode === 'replace';

  const title = item
    ? 'Chỉnh sửa hoạt động'
    : `Thêm địa điểm vào Ngày ${day.dayNumber}`;

  // Chỉ cho hoán đổi với những hoạt động
  // thuộc ngày chưa bắt đầu.
  const options = rows
    .filter((r) => r.editable)
    .flatMap((r) =>
      r.stops
        .filter(
          (s) =>
            s.item.status === 'PLANNED' &&
            s.item.itemId !== item?.itemId,
        )
        .map((s) => ({
          day: r.day,
          item: s.item,
        })),
    );

  const swap = options.find(
    (s) => String(s.item.itemId) === swapId,
  );

  async function save() {
    if (
      saving ||
      (picking && !place) ||
      (mode === 'swap' && !swap)
    ) {
      return;
    }

    if (
      mode !== 'swap' &&
      (!start || !end || start >= end)
    ) {
      setError(
        'Hãy chọn đủ hai mốc giờ. Giờ kết thúc phải sau giờ bắt đầu.',
      );

      return;
    }

    setSaving(true);
    setError('');

    const times = {
      startTime: start + ':00',
      endTime: end + ':00',
    };

    try {
      if (item) {
        const change =
          mode === 'swap' && swap
            ? {
              swapWithItemId:
              swap.item.itemId,
            }
            : {
              ...times,

              ...(mode === 'replace' && place
                ? {
                  placeId: place.id,
                }
                : {}),
            };

        await clientRequest<void>(
          `/travel-plans/${trip.planId}/itineraries/active/edit-activity`,
          {
            method: 'PUT',
            timeoutMs: 60_000,

            body: {
              itineraryId: trip.itineraryId,
              itemId: item.itemId,
              ...change,
            },
          },
        );
      } else if (place) {
        await tripFlowApi.addItem(day.dayId, {
          placeId: place.id,
          ...times,
        });
      }

      // Tải lại lịch để lấy các cảnh báo mới.
      saved();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <Dialog
      label={title}
      onClose={() => {
        if (!saving) close();
      }}
      className="max-w-xl"
    >
      <fieldset
        disabled={saving}
        className="min-w-0 space-y-4 p-5 text-sm text-slate-800"
      >
        <header>
          <button
            className={light + ' float-right'}
            aria-label="Đóng"
            onClick={close}
          >
            <Icon name="close" />
          </button>

          <p>
            Ngày {day.dayNumber} ·{' '}
            {date(day.visitDate)} ·{' '}
            {trip.destination}
          </p>

          <h2 className="text-lg font-bold">
            {title}
          </h2>

          {item && (
            <p>
              {item.placeName} · {slot(item)}
            </p>
          )}
        </header>

        {item && mode !== 'add' && (
          <EditButtons
            selected={mode}
            choose={(m) => {
              if (m !== mode) {
                setMode(m);
                setPlace(null);
                setSwapId('');
                setError('');
              }
            }}
          />
        )}

        {picking && (
          <PlacePicker
            trip={trip}
            codes={
              plan?.recommendationOptions
                ?.provinceCodes
            }
            selected={place}
            choose={(p) => {
              setPlace(p);
              setError('');
            }}
          />
        )}

        {mode === 'swap' && item ? (
          <div className="space-y-3">
            <label>
              Chọn địa điểm muốn đổi vị trí

              <select
                className={field}
                value={swapId}
                onChange={(e) => {
                  setSwapId(e.target.value);
                  setError('');
                }}
              >
                <option value="">
                  Chọn ngày và địa điểm...
                </option>

                {options.map((o) => (
                  <option
                    key={o.item.itemId}
                    value={o.item.itemId}
                  >
                    Ngày {o.day.dayNumber} ·{' '}
                    {slot(o.item)} ·{' '}
                    {o.item.placeName}
                  </option>
                ))}
              </select>
            </label>

            {!options.length && (
              <p>
                Không có hoạt động khác trong
                các ngày chưa bắt đầu.
              </p>
            )}

            {swap && (
              <div className="rounded-xl bg-cyan-50 p-3">
                <b>
                  Vị trí sau khi hoán đổi
                </b>

                <p>
                  Ngày {day.dayNumber} ·{' '}
                  {slot(item)} ·{' '}
                  {swap.item.placeName}
                </p>

                <p>
                  Ngày {swap.day.dayNumber} ·{' '}
                  {slot(swap.item)} ·{' '}
                  {item.placeName}
                </p>
              </div>
            )}

            <p>
              Hai địa điểm đổi vị trí và giữ
              khung giờ của từng vị trí. Hãy
              kiểm tra giờ mở cửa và thời gian
              di chuyển.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <label>
              Giờ bắt đầu

              <input
                className={field}
                type="time"
                value={start}
                onChange={(e) => {
                  setTime([
                    e.target.value,
                    end,
                  ]);

                  setError('');
                }}
              />
            </label>

            <label>
              Giờ kết thúc

              <input
                className={field}
                type="time"
                value={end}
                onChange={(e) => {
                  setTime([
                    start,
                    e.target.value,
                  ]);

                  setError('');
                }}
              />
            </label>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="text-red-700"
          >
            {error}
          </p>
        )}

        <footer className="flex justify-end gap-2">
          <button
            className={light}
            onClick={close}
          >
            Hủy
          </button>

          <button
            className={primary}
            disabled={
              saving ||
              (picking && !place) ||
              (mode === 'swap' && !swap)
            }
            onClick={() => void save()}
          >
            {saving
              ? 'Đang lưu...'
              : item
                ? 'Lưu thay đổi'
                : `Thêm vào Ngày ${day.dayNumber}`}
          </button>
        </footer>
      </fieldset>
    </Dialog>
  );
}

// ======================================================
// NGÂN SÁCH CHUYẾN ĐI
// ======================================================

function Budget({
                  trip,
                }: {
  trip: Overview;
}) {
  const {
    totalEstimatedCost: total,
    budget,
    currency,
  } = trip;

  const diff =
    budget == null || total == null
      ? null
      : budget - total;

  const pct =
    budget != null &&
    budget > 0 &&
    total != null
      ? Math.round((total * 100) / budget)
      : null;

  return (
    <section className={card + ' space-y-2'}>
      <h3 className="font-bold">
        Ngân sách chuyến đi
      </h3>

      <p>Tổng chi phí dự kiến</p>

      <p className="text-xl font-bold text-cyan-800">
        {money(total, currency)}
      </p>

      <p>
        Ngân sách kế hoạch ·{' '}
        {money(budget, currency)}
      </p>

      {pct != null && (
        <>
          <progress
            className="w-full accent-cyan-700"
            aria-label="Tỷ lệ ngân sách dự kiến"
            max={100}
            value={Math.min(100, pct)}
          />

          <p>
            {pct}% ngân sách dự kiến
          </p>
        </>
      )}

      {diff != null && (
        <p
          className={
            diff < 0
              ? 'font-bold text-red-700'
              : 'font-bold text-emerald-700'
          }
        >
          {diff < 0
            ? 'Vượt ngân sách dự kiến'
            : 'Còn lại so với ngân sách'}{' '}
          · {money(Math.abs(diff), currency)}
        </p>
      )}

      <p className="text-xs leading-5 text-slate-600">
        Ước tính có thể chưa bao gồm lưu trú,
        ăn uống, đi lại và dịch vụ chưa có giá.
      </p>
    </section>
  );
}

// ======================================================
// ĐÁNH GIÁ CHUYẾN ĐI
// ======================================================

function Feedback({
                    planId,
                    completed,
                  }: {
  planId: number;
  completed: boolean;
}) {
  const { user } = useClientAuth();

  const [feedback, setFeedback] =
    useState<TripFeedbackResponse | null>(null);

  const [show, setShow] = useState(false);

  useEffect(() => {
    let live = true;

    let timer: number | undefined;

    tripFlowApi
      .feedback(planId)
      .catch((e) => {
        if (
          e instanceof ClientApiError &&
          e.status === 404
        ) {
          return null;
        }

        return undefined;
      })
      .then((result) => {
        if (!live || result === undefined) {
          return;
        }

        setFeedback(result);

        if (completed && !result) {
          timer = window.setTimeout(
            () => setShow(true),
            1000,
          );
        }
      });

    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [planId, completed]);

  return (
    <>
      {feedback && (
        <section className={card}>
          <h3 className="font-bold">
            Đánh giá của bạn
          </h3>

          <div className="my-2 flex flex-wrap items-center gap-2">
            <Avatar
              url={user?.avatarUrl}
              size={36}
              iconSize={21}
            />

            <b>{user?.name ?? 'Bạn'}</b>

            <span
              className="text-amber-600"
              aria-label={`${feedback.rating} sao`}
            >
              {[1, 2, 3, 4, 5].map((i) => (
                <Icon
                  key={i}
                  name="star"
                  filled={
                    i <= feedback.rating
                  }
                />
              ))}
            </span>
          </div>

          <p className="whitespace-pre-line">
            {feedback.comment}
          </p>
        </section>
      )}

      {show && (
        <TripFeedbackModal
          planId={planId}
          onClose={() => setShow(false)}
          onSubmitted={setFeedback}
        />
      )}
    </>
  );
}

// ======================================================
// GIAO DIỆN TỔNG QUAN LỊCH TRÌNH
// ======================================================

function TripView({
                    data,
                    selectedUrl,
                    reload,
                    savedDay,
                  }: {
  data: Data;
  selectedUrl: string;
  reload: (day?: number) => void;
  savedDay?: number;
}) {
  const { trip, plan } = data;

  const {
    planId,
    itineraryId,
    currency,
  } = trip;

  const navigate = useNavigate();

  const location = useLocation();

  const gps = useGpsTracker(true);

  const [notice, showNotice] = useNotice();

  const [target, setTarget] =
    useState<Target | null>(null);

  const [early, setEarly] =
    useState<Day | null>(null);

  const [starting, setStarting] =
    useState<number | null>(null);

  const [forecasts, setForecasts] =
    useState<Forecasts>(new Map());

  const schedule = useMemo(
    () => buildSchedule(data),
    [data],
  );

  const {
    rows,
    incomplete,
    active,
  } = schedule;

  // Xác định phương tiện hiển thị trên bản đồ.
  const options = plan?.recommendationOptions;

  const modes =
    options?.transports ??
    (options?.transport
      ? [options.transport]
      : []);

  const mode =
    modes.find(
      (m) =>
        m === 'car' ||
        m === 'motorbike',
    ) ??
    modes[0] ??
    'car';

  const vehicle: GoongVehicle | null =
    mode === 'motorbike'
      ? 'bike'
      : mode === 'car'
        ? 'car'
        : null;

  // Nhận cảnh báo từ SelectedPlacesPage.
  // Chỉ nhận đúng kế hoạch và đúng lịch trình.
  const [generated] = useState(() => {
    const s = location.state;

    return !savedDay &&
    s?.planId === planId &&
    s.itineraryId === itineraryId
      ? messages(s.generationWarnings)
      : [];
  });

  // Xóa cảnh báo tạm thời khỏi navigation state
  // để tránh hiển thị lại dữ liệu cũ sau chỉnh sửa.
  useEffect(() => {
    if (
      location.state?.generationWarnings == null
    ) {
      return;
    }

    const {
      generationWarnings: _warnings,
      ...rest
    } = location.state;

    navigate(
      location.pathname +
      location.search +
      location.hash,
      {
        replace: true,
        state: rest,
      },
    );
  }, [location, navigate]);

  // Lấy dự báo thời tiết theo từng địa điểm.
  useEffect(() => {
    let live = true;

    weatherApi
      .forItinerary(itineraryId)
      .then((res) => {
        if (live) {
          setForecasts(
            new Map(
              res.places.map((p) => [
                p.placeId,
                p,
              ]),
            ),
          );
        }
      })
      .catch(() => {
        // Vẫn xem được lịch khi chưa có dự báo.
      });

    return () => {
      live = false;
    };
  }, [itineraryId]);

  // Quay lại ngày vừa chỉnh sửa.
  useEffect(() => {
    const row = rows.find(
      (r) => r.day.dayNumber === savedDay,
    );

    if (row) {
      goToDay(row.day);
    }
  }, [rows, savedDay]);

  // ====================================================
  // BẮT ĐẦU NGÀY DU LỊCH
  // ====================================================

  async function begin(n: number) {
    if (starting !== null) return;

    setStarting(n);

    try {
      await tripFlowApi.startTripDay(
        planId,
        n,
      );

      navigate(
        `${liveMapPath(n)}?planId=${planId}`,
      );
    } catch (e) {
      showNotice(errorMessage(e));
      setStarting(null);
    }
  }

  function requestStart(
    row: Row,
    previous?: Row,
  ) {
    const { day, state } = row;

    if (state === 'IN_PROGRESS') {
      navigate(
        `${liveMapPath(day.dayNumber)}?planId=${planId}`,
      );
    } else if (previous) {
      showNotice(
        `Bạn cần hoàn thành Ngày ${previous.day.dayNumber} trước.`,
      );
    } else if (
      day.visitDate &&
      day.visitDate > localDate()
    ) {
      setEarly(day);
    } else {
      void begin(day.dayNumber);
    }
  }

  // ====================================================
  // THỐNG KÊ CHUYẾN ĐI
  // ====================================================

  const all = rows.flatMap(
    (r) => r.day.activities,
  );

  const highlights = [
    ...new Map(
      all.map((a) => [
        a.placeId,
        {
          id: a.placeId,
          name: a.placeName,
          imageUrl: a.imageUrl ?? '',
        },
      ]),
    ).values(),
  ]
    .filter((a) => a.imageUrl)
    .slice(0, 5);

  const stats = [
    [
      'calendar_month',
      'Thời lượng',
      `${rows.length} ngày`,
    ],
    [
      'place',
      'Hoạt động',
      `${all.length} địa điểm`,
    ],
    [
      'account_balance_wallet',
      'Chi phí dự kiến',
      money(
        trip.totalEstimatedCost,
        currency,
      ),
    ],
    [
      'savings',
      'Ngân sách',
      money(trip.budget, currency),
    ],
  ];

  return (
    <div className="space-y-5 break-words text-sm leading-6 text-slate-800">
      {/* Cảnh báo quan trọng được đặt đầu trang */}

      <Warnings
        trip={trip}
        schedule={schedule}
        generated={generated}
      />

      {/* Thông tin chuyến đi */}

      <section className="overflow-hidden rounded-3xl bg-cyan-700 p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide">
              HÀNH TRÌNH CỦA BẠN
            </p>

            <h2 className="my-2 text-3xl font-extrabold">
              {trip.itineraryTitle}
            </h2>

            <p>
              {trip.destination} ·{' '}
              {date(trip.startDate)} –{' '}
              {date(trip.endDate)}
            </p>

            {trip.itineraryNotes && (
              <p className="mt-2 whitespace-pre-line">
                {trip.itineraryNotes}
              </p>
            )}
          </div>

          <p className="rounded-xl bg-white/15 px-3 py-2">
            {plan
              ? statuses[plan.status] + ' · '
              : ''}

            Phiên bản {trip.versionNumber}
          </p>
        </div>

        {highlights.length > 0 && (
          <PlaceHighlightList
            items={highlights}
            className="mt-5"
          />
        )}
      </section>

      {/* Các thẻ thống kê */}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(
          ([icon, label, value]) => (
            <div
              key={label}
              className={card}
            >
              <p className="flex items-center gap-2 text-xs text-cyan-800">
                <Icon name={icon} />

                {label}
              </p>

              <p className="mt-1 font-bold sm:text-lg">
                {value}
              </p>
            </div>
          ),
        )}
      </div>

      {incomplete && (
        <div className={warning}>
          Chưa lấy đủ trạng thái chuyến đi.
          Hãy tải lại trước khi chỉnh sửa hoặc
          bắt đầu ngày.{' '}

          <button
            className={light}
            onClick={() => reload()}
          >
            Thử tải lại
          </button>
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold">
              Lịch trình từng ngày
            </h2>

            <Link
              to={selectedUrl}
              className={light}
            >
              Địa điểm đã chọn
            </Link>
          </div>

          {/* Chuyển nhanh giữa các ngày */}

          <nav
            aria-label="Đi nhanh tới ngày"
            className="flex gap-2 overflow-x-auto lg:hidden"
          >
            {rows.map(
              ({ day, flagged }) => (
                <button
                  key={day.dayId}
                  className={
                    light + ' shrink-0'
                  }
                  onClick={() => goToDay(day)}
                >
                  Ngày {day.dayNumber}

                  {flagged && (
                    <Icon name="warning" />
                  )}
                </button>
              ),
            )}
          </nav>

          {!rows.length && (
            <p className={card}>
              Lịch trình chưa có ngày hoặc
              hoạt động nào.
            </p>
          )}

          {rows.map((row, i) => {
            const previous = rows
              .slice(0, i)
              .find(
                (r) =>
                  r.state !== 'COMPLETED',
              );

            return (
              <div
                key={row.day.dayId}
                className="space-y-2"
              >
                {savedDay ===
                  row.day.dayNumber && (
                    <p
                      role="status"
                      className="font-bold text-emerald-700"
                    >
                      Đã lưu thay đổi lịch trình.
                    </p>
                  )}

                <DayCard
                  row={row}
                  trip={trip}
                  gps={gps}
                  vehicle={vehicle}
                  forecasts={forecasts}
                  edit={setTarget}
                  active={active}
                  locked={!!previous}
                  starting={starting}
                  start={() =>
                    requestStart(
                      row,
                      previous,
                    )
                  }
                />
              </div>
            );
          })}
        </div>

        {/* Cột bên phải */}

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-20">
          <Budget trip={trip} />

          {rows.length > 0 && (
            <nav
              aria-label="Danh sách ngày"
              className={
                card + ' hidden lg:block'
              }
            >
              <h3 className="font-bold">
                Các ngày trong chuyến đi
              </h3>

              <div className="max-h-64 overflow-y-auto">
                {rows.map(
                  ({ day, flagged }) => (
                    <button
                      key={day.dayId}
                      onClick={() =>
                        goToDay(day)
                      }
                      className="mt-1 flex w-full items-center justify-between rounded-xl p-2 text-left hover:bg-cyan-50"
                    >
                      <span>
                        <b>
                          {day.title ||
                            `Ngày ${day.dayNumber}`}
                        </b>

                        <small className="block">
                          {day.activities.length}{' '}
                          hoạt động ·{' '}
                          {date(day.visitDate)}
                        </small>
                      </span>

                      <Icon
                        name={
                          flagged
                            ? 'warning'
                            : 'chevron_right'
                        }
                        className={
                          flagged
                            ? 'text-amber-700'
                            : 'text-cyan-800'
                        }
                      />
                    </button>
                  ),
                )}
              </div>
            </nav>
          )}

          <p className="px-2 text-xs leading-5 text-slate-600">
            Thời gian di chuyển là ước tính.
            Bạn có thể chỉnh sửa các ngày chưa
            bắt đầu khi chuyến đi còn hiệu lực.
          </p>
        </aside>
      </div>

      {/* Đánh giá chuyến đi */}

      <Feedback
        planId={planId}
        completed={
          plan?.status === 'COMPLETED'
        }
      />

      {/* Modal chỉnh sửa */}

      {target && (
        <Editor
          target={target}
          data={data}
          rows={rows}
          close={() => setTarget(null)}
          saved={() =>
            reload(target.day.dayNumber)
          }
        />
      )}

      {/* Xác nhận bắt đầu sớm */}

      {early && (
        <ConfirmDialog
          title={
            early.dayNumber === 1
              ? 'Bắt đầu chuyến đi sớm?'
              : `Bắt đầu Ngày ${early.dayNumber} sớm?`
          }
          message={
            early.dayNumber === 1
              ? `Dự kiến khởi hành ngày ${date(early.visitDate)}. Nếu bắt đầu hôm nay, lịch sẽ chuyển sang ${date(localDate())} – ${date(localDate(rows.length - 1))}.`
              : `Ngày ${early.dayNumber} dự kiến vào ${date(early.visitDate)}. Bạn muốn bắt đầu ngay hôm nay?`
          }
          confirmLabel="Bắt đầu ngay"
          cancelLabel="Hủy"
          onConfirm={() =>
            void begin(early.dayNumber)
          }
          onClose={() => setEarly(null)}
        />
      )}

      <NoticeToast message={notice} />
    </div>
  );
}

// ======================================================
// TẢI DỮ LIỆU TỪ BACKEND
// ======================================================

function OverviewLoader({
                          planId,
                        }: {
  planId: number;
}) {
  const valid =
    Number.isSafeInteger(planId) &&
    planId > 0;

  const selectedUrl = valid
    ? `${CLIENT_ROUTES.TRIP_PLAN_SELECTED}?planId=${planId}`
    : CLIENT_ROUTES.TRIP_PLAN;

  const [data, setData] =
    useState<Data | null>(null);

  const [error, setError] = useState('');

  const [missing, setMissing] =
    useState(false);

  const [revision, setRevision] =
    useState(0);

  const [savedDay, setSavedDay] =
    useState<number>();

  function reload(day?: number) {
    setData(null);
    setError('');
    setMissing(false);

    if (day != null) {
      setSavedDay(day);
    }

    setRevision((v) => v + 1);
  }

  useEffect(() => {
    if (!valid) return;

    let live = true;

    Promise.all([
      tripFlowApi.overview(planId),

      tripFlowApi
        .plan(planId)
        .catch(() => null),

      tripFlowApi
        .tripProgress(planId)
        .catch(() => null),
    ])
      .then(([trip, plan, progress]) => {
        if (!live) return;

        if (trip.planId !== planId) {
          throw new Error(
            'Lịch trình không thuộc kế hoạch đã chọn.',
          );
        }

        setData({
          trip,
          plan,
          progress,
        });
      })
      .catch((e) => {
        if (!live) return;

        setMissing(
          e instanceof ClientApiError &&
          e.status === 404,
        );

        setError(errorMessage(e));
      });

    return () => {
      live = false;
    };
  }, [valid, planId, revision]);

  return (
    <div className="pb-28 md:pb-8">
      <PageBar
        title="Lịch trình của bạn"
        subtitle={data?.trip.destination}
        backTo={selectedUrl}
        actions={
          <Link
            to={CLIENT_ROUTES.TRIPS}
            className={light}
          >
            Chuyến đi của tôi
          </Link>
        }
      />

      {!valid || error ? (
        <section
          className={
            card + ' space-y-3 text-center'
          }
        >
          <h2 className="font-bold">
            {missing
              ? 'Chưa tìm thấy lịch trình đã tạo'
              : 'Không thể tải lịch trình'}
          </h2>

          <p role="alert">
            {!valid
              ? 'Thiếu mã kế hoạch hợp lệ. Hãy mở lịch trình từ chuyến đi của bạn.'
              : missing
                ? 'Hãy kiểm tra địa điểm đã chọn và tạo lịch trình.'
                : error}
          </p>

          {savedDay && (
            <p>
              Thay đổi đã được lưu. Hãy tải
              lại để xem lịch mới.
            </p>
          )}

          {valid && (
            <button
              className={light}
              onClick={() => reload()}
            >
              Thử tải lại
            </button>
          )}

          <Link
            className={primary}
            to={selectedUrl}
          >
            {valid
              ? 'Xem địa điểm đã chọn'
              : 'Tạo kế hoạch'}
          </Link>
        </section>
      ) : data ? (
        <TripView
          data={data}
          selectedUrl={selectedUrl}
          reload={reload}
          savedDay={savedDay}
        />
      ) : (
        <p
          role="status"
          className={card}
        >
          Đang tải lịch trình...
        </p>
      )}
    </div>
  );
}

// ======================================================
// COMPONENT CHÍNH
// ======================================================

export default function ItineraryOverviewPage() {
  const [params] = useSearchParams();

  const planId = Number(
    params.get('planId'),
  );

  return (
    <OverviewLoader
      key={String(planId)}
      planId={planId}
    />
  );
}