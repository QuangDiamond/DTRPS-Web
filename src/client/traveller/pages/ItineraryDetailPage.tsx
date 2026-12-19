import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icon } from '@/shared/components';
import { ClientApiError, errorMessage } from '@/client/api/http';
import {
  tripFlowApi,
  type ItineraryActivity,
  type ItineraryOverview,
  type ItineraryOverviewDay,
  type TravelPlanResponse,
  type TripProgressResponse,
  type TripActivityStatus,
} from '@/client/api/tripFlowApi';
import {
  CLIENT_ROUTES,
  itineraryDayPath,
  liveMapPath,
  placePath,
} from '@/client/routePaths';
import {
  DAILY_TRAVEL_WARNING,
  FAR_TRAVEL_MINUTES,
  getDayTravel,
  hasTimeSlot,
} from '@/client/traveller/dayTravel';
import {
  weatherApi,
  type WeatherImpactedItem,
} from '@/client/api/weatherApi';
import WeatherImpactBanner from '@/client/traveller/components/WeatherImpactBanner';
import { ConfirmDialog, NoticeToast } from '@/client/ui/Overlay';
import PageBar, { BarIconButton } from '@/client/ui/PageBar';
import { useNotice } from '@/client/ui/useNotice';

// ======================================================
// GIAO DIỆN DÙNG CHUNG
// ======================================================

const card =
  'min-w-0 rounded-2xl border border-slate-200 bg-white p-4';

const button =
  'inline-flex items-center justify-center gap-1 rounded-xl px-4 py-2.5 text-xs font-bold disabled:opacity-50';

const primary =
  button + ' bg-cyan-700 text-white hover:bg-cyan-800';

const secondary =
  button + ' bg-cyan-50 text-cyan-800 hover:bg-cyan-100';

const warning =
  'rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950';

const warningMarker =
  /^\s*\[Cảnh báo lịch trình\]\s*/i;

type Overview = ItineraryOverview;
type Day = ItineraryOverviewDay;
type Activity = ItineraryActivity;
type DayTravel = ReturnType<typeof getDayTravel>;

type Data = {
  overview: Overview;
  plan: TravelPlanResponse | null;
  progress: TripProgressResponse | null;
};

// ======================================================
// ĐỊNH DẠNG DỮ LIỆU
// ======================================================

function formatMoney(
  value: number | null | undefined,
  currency: string,
) {
  return value == null
    ? 'Chưa có ước tính'
    : value.toLocaleString('vi-VN') + ' ' + currency;
}

function formatDate(value: string) {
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

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return hours
    ? `${hours} giờ${rest ? ' ' + rest + ' phút' : ''}`
    : `${rest} phút`;
}

function formatDistance(
  meters: number | null | undefined,
) {
  if (
    meters == null ||
    !Number.isFinite(meters) ||
    meters < 0
  ) {
    return '';
  }

  return meters < 1000
    ? `${Math.round(meters)} m`
    : `${(meters / 1000).toLocaleString('vi-VN', {
      maximumFractionDigits: 1,
    })} km`;
}

function slot(a: Activity) {
  return hasTimeSlot(a)
    ? `${a.startTime?.slice(0, 5)} – ${a.endTime?.slice(0, 5)}`
    : 'Chưa có khung giờ phù hợp';
}

function visitDuration(a: Activity) {
  if (!hasTimeSlot(a)) {
    return null;
  }

  const [sh, sm] = (a.startTime ?? '')
    .split(':')
    .map(Number);

  const [eh, em] = (a.endTime ?? '')
    .split(':')
    .map(Number);

  const minutes =
    (eh - sh) * 60 + em - sm;

  return Number.isFinite(minutes) && minutes > 0
    ? formatMinutes(minutes)
    : null;
}

// ======================================================
// THỐNG KÊ THỜI GIAN DI CHUYỂN
// ======================================================

function travelText(t: DayTravel) {
  if (!t.legCount) {
    return 'Chưa có chặng di chuyển giữa các điểm đã xếp giờ';
  }

  if (t.totalTravelMinutes != null) {
    return `Di chuyển dự kiến ${formatMinutes(t.totalTravelMinutes)}`;
  }

  return t.knownLegCount
    ? `Đã tính ${formatMinutes(t.knownTravelMinutes)} cho ${t.knownLegCount}/${t.legCount} chặng`
    : 'Chưa đủ dữ liệu để tính thời gian di chuyển';
}

// ======================================================
// XỬ LÝ GHI CHÚ VÀ CẢNH BÁO
// ======================================================

function messages(value: unknown) {
  const list = Array.isArray(value)
    ? value
    : [value];

  return [
    ...new Set(
      list
        .flatMap((v) =>
          typeof v === 'string'
            ? v.split(/\r?\n/)
            : [],
        )
        .map((s) =>
          s.replace(warningMarker, '').trim(),
        )
        .filter(Boolean),
    ),
  ];
}

function readNotes(a: Activity) {
  const lines =
    a.notes?.split(/\r?\n/) ?? [];

  return {
    personal:
      a.personalNotes === undefined
        ? lines
          .filter((s) => !warningMarker.test(s))
          .join('\n')
          .trim()
        : a.personalNotes,

    warnings: messages(
      a.warnings ??
      lines.filter((s) =>
        warningMarker.test(s),
      ),
    ),
  };
}

// ======================================================
// CẢNH BÁO DI CHUYỂN GIỮA CÁC KHU VỰC
// ======================================================

function readAreaWarnings(
  overview: Overview,
) {
  const groups = new Map<
    string,
    Set<number>
  >();

  function add(
    message: string,
    days: number[],
  ) {
    const set =
      groups.get(message) ??
      new Set<number>();

    days.forEach((n) => set.add(n));

    groups.set(message, set);
  }

  // Ưu tiên dữ liệu cảnh báo từ Backend.
  for (const group of overview.areaWarnings ?? []) {
    messages(group.message).forEach(
      (msg) =>
        add(
          msg,
          group.dayNumbers ?? [],
        ),
    );
  }

  // Hỗ trợ lịch trình cũ chưa có areaWarnings.
  for (const day of overview.days) {
    const all = [
      ...messages(day.warnings ?? day.notes),

      ...day.activities.flatMap(
        (a) => readNotes(a).warnings,
      ),
    ];

    for (const msg of all) {
      if (
        groups.has(msg) ||
        /^Lịch (?:ban đầu )?có chặng dài giữa khu vực/i.test(
          msg,
        )
      ) {
        add(msg, [day.dayNumber]);
      }
    }
  }

  return groups;
}

function hasDayWarning(
  day: Day,
  areas: Map<string, Set<number>>,
) {
  const t = getDayTravel(day);

  return (
    [...areas.values()].some(
      (ns) => ns.has(day.dayNumber),
    ) ||
    day.hasWarnings ||
    t.exceedsDailyTravelLimit ||
    t.unscheduledCount > 0 ||
    t.longTravelCount > 0 ||
    t.unknownLegCount > 0 ||
    messages(day.warnings ?? day.notes).length > 0 ||
    day.activities.some(
      (a) => readNotes(a).warnings.length > 0,
    )
  );
}

function activityWarnings(
  a: Activity,
  hidden: Set<string>,
) {
  return readNotes(a).warnings.filter(
    (msg) => !hidden.has(msg),
  );
}

// ======================================================
// THẺ HOẠT ĐỘNG
// ======================================================

function ActivityCard({
                        activity: a,
                        index,
                        fromPrevious,
                        currency,
                        status,
                        hidden,
                      }: {
  activity: Activity;
  index: number;
  fromPrevious: boolean;
  currency: string;
  status?: TripActivityStatus;
  hidden: Set<string>;
}) {
  const duration = visitDuration(a);

  const minutes = a.travelTimeMinutes;

  const known =
    typeof minutes === 'number' &&
    Number.isFinite(minutes) &&
    minutes >= 0;

  const far =
    known && minutes > FAR_TRAVEL_MINUTES;

  const { personal } = readNotes(a);

  const alerts = activityWarnings(a, hidden);

  const distance = formatDistance(
    a.travelDistanceMeters,
  );

  return (
    <li
      id={`itinerary-activity-${a.itemId}`}
      className="relative min-w-0 space-y-2 pl-8"
    >
      <span className="absolute left-0 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-cyan-100 text-xs font-bold text-cyan-800">
        {index + 1}
      </span>

      {/* Chỉ hiển thị chặng di chuyển giữa
          những địa điểm đã được xếp giờ. */}

      {fromPrevious && (
        <div
          className={
            far
              ? warning
              : 'rounded-xl bg-slate-100 p-3 text-xs text-slate-700'
          }
        >
          <p className="flex flex-wrap items-center gap-1">
            <Icon
              name={
                far
                  ? 'warning'
                  : 'directions_car'
              }
            />

            {far
              ? 'Chặng di chuyển dài'
              : 'Di chuyển từ điểm trước'}{' '}
            ·{' '}

            <b>
              {known
                ? formatMinutes(minutes)
                : 'Chưa rõ thời gian'}
            </b>

            {distance && ` · ${distance}`}

            {a.transportModeName &&
              ` · ${a.transportModeName}`}
          </p>

          {far && (
            <p>
              Cân nhắc gom các điểm gần nhau vào
              cùng ngày.
            </p>
          )}
        </div>
      )}

      <article className={card + ' space-y-3'}>
        {/* Thời gian hoạt động */}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <b
            className={
              hasTimeSlot(a)
                ? 'text-cyan-800'
                : 'text-amber-800'
            }
          >
            <Icon
              name={
                hasTimeSlot(a)
                  ? 'schedule'
                  : 'warning'
              }
              className="mr-1 text-base"
            />

            {slot(a)}
          </b>

          {duration && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">
              {duration}
            </span>
          )}
        </div>

        {/* Thông tin địa điểm */}

        <div className="flex items-start gap-3">
          <Link
            to={placePath(String(a.placeId))}
            className="flex h-[70px] w-[70px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cyan-50"
          >
            {a.imageUrl ? (
              <img
                src={a.imageUrl}
                alt={a.placeName}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              <Icon
                name="place"
                className="text-3xl text-cyan-700"
              />
            )}
          </Link>

          <div className="min-w-0 flex-1">
            <Link
              to={placePath(String(a.placeId))}
              className="font-extrabold text-cyan-950 hover:text-cyan-700"
            >
              {a.placeName}
            </Link>

            <p className="mt-1 break-words text-xs text-slate-600">
              {a.placeAddress ||
                'Chưa cập nhật địa chỉ'}
            </p>

            <p className="mt-2 font-bold text-cyan-700">
              {formatMoney(
                a.estimatedCost,
                currency,
              )}
            </p>
          </div>
        </div>

        {/* Ghi chú cá nhân */}

        {personal && (
          <div className="rounded-xl bg-cyan-50 p-3 text-xs text-slate-700">
            <b>Ghi chú</b>

            <p className="mt-1 whitespace-pre-line break-words">
              {personal}
            </p>
          </div>
        )}

        {/* Cảnh báo của từng địa điểm */}

        {alerts.map((msg) => (
          <p
            key={msg}
            className={warning}
          >
            {msg}
          </p>
        ))}

        {/* Trạng thái tham quan thực tế */}

        {status && status !== 'PENDING' && (
          <p className="inline-flex items-center gap-1 text-xs font-bold text-cyan-800">
            <Icon
              name={
                status === 'COMPLETED'
                  ? 'check_circle'
                  : 'skip_next'
              }
            />

            {status === 'COMPLETED'
              ? 'Đã tham quan'
              : 'Đã bỏ qua'}
          </p>
        )}
      </article>
    </li>
  );
}

// ======================================================
// CẢNH BÁO RIÊNG CỦA TỪNG NGÀY
// ======================================================

function DayWarnings({
                       day,
                       travel,
                       areas,
                       days,
                       editable,
                       overviewUrl,
                       dayUrl,
                     }: {
  day: Day;
  travel: DayTravel;
  areas: Map<string, Set<number>>;
  days: Day[];
  editable: boolean;
  overviewUrl: string;
  dayUrl: (n: number) => string;
}) {
  const related = [...areas].filter(
    ([, ns]) => ns.has(day.dayNumber),
  );

  const local = messages(
    day.warnings ?? day.notes,
  ).filter((msg) => !areas.has(msg));

  const hidden = new Set([
    ...areas.keys(),
    ...local,
  ]);

  const itemAlerts = day.activities.some(
    (a) =>
      activityWarnings(a, hidden).length > 0,
  );

  if (!hasDayWarning(day, areas)) {
    return null;
  }

  return (
    <section
      className={warning + ' space-y-2'}
      role="status"
    >
      <h2 className="flex items-center gap-2 font-extrabold">
        <Icon name="warning" />

        Lưu ý về lịch trình
      </h2>

      {/* Cảnh báo di chuyển giữa các khu vực */}

      {related.map(([msg, numbers]) => (
        <div
          key={msg}
          className="rounded-lg bg-white/80 p-3"
        >
          <p className="font-semibold">
            {msg}
          </p>

          <div className="mt-2 flex flex-wrap gap-2">
            {days
              .filter(
                (d) =>
                  numbers.has(d.dayNumber) &&
                  d.dayNumber !== day.dayNumber,
              )
              .map((d) => (
                <Link
                  key={d.dayId}
                  className={secondary}
                  to={dayUrl(d.dayNumber)}
                >
                  Xem Ngày {d.dayNumber}
                </Link>
              ))}
          </div>
        </div>
      ))}

      {local.map((msg) => (
        <p key={msg}>{msg}</p>
      ))}

      {/* Tổng thời gian vượt ngưỡng */}

      {travel.exceedsDailyTravelLimit && (
        <p>
          {travel.unknownLegCount
            ? 'Phần thời gian đã tính được trên '
            : 'Tổng thời gian di chuyển trên '}

          {formatMinutes(DAILY_TRAVEL_WARNING)} (
          {formatMinutes(travel.knownTravelMinutes)}{' '}
          đã ước tính).
        </p>
      )}

      {/* Các chặng di chuyển quá xa */}

      {travel.longTravelCount > 0 && (
        <p>
          Có {travel.longTravelCount} chặng di chuyển
          dài hơn {FAR_TRAVEL_MINUTES} phút.
        </p>
      )}

      {/* Thiếu dữ liệu thời gian */}

      {travel.unknownLegCount > 0 && (
        <p>
          Còn {travel.unknownLegCount} chặng chưa
          xác định được thời gian di chuyển.
        </p>
      )}

      {/* Những điểm chưa xếp được giờ */}

      {travel.unscheduledCount > 0 && (
        <p>
          Có {travel.unscheduledCount} địa điểm
          chưa có khung giờ phù hợp. Nên xem lại
          trước khi khởi hành.
        </p>
      )}

      {itemAlerts && (
        <p>
          Xem thêm lưu ý tại từng hoạt động bên dưới.
        </p>
      )}

      {editable && (
        <div className="border-t border-amber-200 pt-2">
          <p>
            Về tổng quan để đổi giờ hoặc hoán đổi
            địa điểm giữa các ngày chưa bắt đầu.
          </p>

          <Link
            className={secondary + ' mt-2'}
            to={overviewUrl}
          >
            <Icon name="edit_calendar" />

            Điều chỉnh lịch trình
          </Link>
        </div>
      )}
    </section>
  );
}

// ======================================================
// CẢNH BÁO VÀ ĐỀ XUẤT THỜI TIẾT
// ======================================================

function WeatherWarnings({
                           itineraryId,
                           day,
                           allowed,
                           editable,
                           applied,
                         }: {
  itineraryId: number;
  day: Day;
  allowed: Day[];
  editable: boolean;
  applied: () => void;
}) {
  const [items, setItems] = useState<
    WeatherImpactedItem[]
  >([]);

  useEffect(() => {
    let active = true;

    weatherApi
      .impact(itineraryId)
      .then((res) => {
        if (active) {
          setItems(res.impactedItems);
        }
      })
      .catch(() => {
        if (active) {
          setItems([]);
        }
      });

    return () => {
      active = false;
    };
  }, [itineraryId]);

  // Chỉ kiểm tra thời tiết với các điểm
  // đã có khung giờ hợp lệ.

  const scheduled = new Set(
    getDayTravel(day).scheduled.map(
      (a) => a.itemId,
    ),
  );

  const allowedDates = new Set(
    allowed.map((d) => d.visitDate),
  );

  const current = items.filter(
    (i) =>
      i.dayId === day.dayId &&
      scheduled.has(i.itemId),
  );

  // Không đề xuất chuyển hoạt động sang ngày
  // đã bắt đầu hoặc đã hoàn thành.

  const filtered = current.map((i) => ({
    ...i,

    suggestions: editable
      ? i.suggestions.filter(
        (s) =>
          s.type !== 'CHANGE_DAY' ||
          (s.newDate != null &&
            allowedDates.has(s.newDate)),
      )
      : [],
  }));

  const actionable = filtered.filter(
    (i) => i.suggestions.length > 0,
  );

  const readOnly = filtered.filter(
    (i) => i.suggestions.length === 0,
  );

  return (
    <>
      {readOnly.map((i) => (
        <div
          key={i.itemId}
          className={warning}
        >
          <b>{i.warningMessage}</b>

          <p>
            {i.placeName} · {i.condition}
          </p>

          {!editable && (
            <p>
              Ngày này hiện không thể chỉnh sửa.
            </p>
          )}
        </div>
      ))}

      {actionable.length > 0 && (
        <WeatherImpactBanner
          itineraryId={itineraryId}
          items={actionable}
          onApplied={applied}
        />
      )}
    </>
  );
}

// ======================================================
// TRANG CHI TIẾT LỊCH TRÌNH
// ======================================================

function DetailView({
                      data,
                      dayNumber,
                      overviewUrl,
                      reload,
                      saved,
                    }: {
  data: Data;
  dayNumber: number;
  overviewUrl: string;
  reload: (changed?: boolean) => void;
  saved: boolean;
}) {
  const { overview, plan } = data;

  const navigate = useNavigate();

  const [progress, setProgress] =
    useState(data.progress);

  const [starting, setStarting] =
    useState(false);

  const [early, setEarly] =
    useState(false);

  const [notice, showNotice] =
    useNotice();

  // ====================================================
  // SẮP XẾP DANH SÁCH NGÀY
  // ====================================================

  const days = useMemo(
    () =>
      [...overview.days].sort(
        (a, b) => a.dayNumber - b.dayNumber,
      ),
    [overview],
  );

  const areas = useMemo(
    () => readAreaWarnings(overview),
    [overview],
  );

  const index = days.findIndex(
    (d) => d.dayNumber === dayNumber,
  );

  const day = days[index];

  const previous =
    index > 0 ? days[index - 1] : null;

  const next =
    index >= 0 ? days[index + 1] : null;

  const dayUrl = (n: number) =>
    `${itineraryDayPath(n)}?planId=${overview.planId}`;

  const liveUrl =
    `${liveMapPath(dayNumber)}?planId=${overview.planId}`;

  // ====================================================
  // KIỂM TRA TRẠNG THÁI CHUYẾN ĐI
  // ====================================================

  const validProgress =
    progress &&
    (progress.planId == null ||
      progress.planId === overview.planId) &&
    (progress.itineraryId == null ||
      progress.itineraryId === overview.itineraryId);

  const states = new Map(
    (validProgress ? progress.days : []).map(
      (d) => [d.dayNumber, d],
    ),
  );

  const current = states.get(dayNumber);

  const status = current?.status;

  const incomplete =
    !plan || !validProgress || !status;

  const active =
    !!plan &&
    !!validProgress &&
    overview.status === 'ACTIVE' &&
    plan.status !== 'COMPLETED' &&
    plan.status !== 'CANCELLED' &&
    progress.status !== 'COMPLETED' &&
    progress.status !== 'CANCELLED';

  const allowedDays = active
    ? days.filter(
      (d) =>
        states.get(d.dayNumber)?.status ===
        'NOT_STARTED',
    )
    : [];

  const editable =
    active && status === 'NOT_STARTED';

  const earlier = days.find(
    (d) =>
      d.dayNumber < dayNumber &&
      states.get(d.dayNumber)?.status !==
      'COMPLETED',
  );

  const another = days.find(
    (d) =>
      d.dayNumber !== dayNumber &&
      states.get(d.dayNumber)?.status ===
      'IN_PROGRESS',
  );

  const blocked = incomplete
    ? 'Chưa lấy đủ trạng thái chuyến đi. Hãy thử tải lại.'
    : !active
      ? 'Chuyến đi hiện không thể bắt đầu hoặc chỉnh sửa.'
      : status === 'CANCELLED'
        ? 'Ngày tham quan đã bị hủy.'
        : status === 'NOT_STARTED' && earlier
          ? `Bạn cần hoàn thành Ngày ${earlier.dayNumber} trước.`
          : status === 'NOT_STARTED' && another
            ? `Hãy hoàn thành Ngày ${another.dayNumber} đang thực hiện trước.`
            : null;

  // ====================================================
  // NGÀY KHÔNG TỒN TẠI
  // ====================================================

  if (!day) {
    return (
      <>
        <PageBar
          title="Chi tiết lịch trình"
          subtitle={overview.destination}
          backTo={overviewUrl}
        />

        <section
          className={card + ' space-y-3 text-center'}
        >
          <h2 className="font-bold">
            Không tìm thấy ngày {dayNumber}
          </h2>

          <p>
            Ngày này không thuộc lịch trình đang
            hoạt động.
          </p>

          <Link
            className={primary}
            to={overviewUrl}
          >
            Xem tất cả các ngày
          </Link>
        </section>
      </>
    );
  }

  // ====================================================
  // PHÂN LOẠI HOẠT ĐỘNG
  // ====================================================

  const travel = getDayTravel(day);

  const scheduledIds = new Set(
    travel.scheduled.map((a) => a.itemId),
  );

  const pendingIds = new Set(
    travel.unscheduled.map((a) => a.itemId),
  );

  const other = [...day.activities]
    .sort((a, b) => a.itemOrder - b.itemOrder)
    .filter(
      (a) =>
        !scheduledIds.has(a.itemId) &&
        !pendingIds.has(a.itemId),
    );

  const groups = [
    {
      title: 'Đã xếp giờ',
      items: travel.scheduled,
      scheduled: true,
    },
    {
      title: 'Điểm chờ xếp giờ',
      items: travel.unscheduled,
      scheduled: false,
    },
    {
      title: 'Hoạt động khác',
      items: other,
      scheduled: false,
    },
  ];

  // Không lặp lại cảnh báo của ngày hoặc
  // cảnh báo khu vực trong từng thẻ hoạt động.

  const hidden = new Set([
    ...areas.keys(),

    ...messages(day.warnings ?? day.notes),
  ]);

  const execution = new Map(
    (current?.activities ?? []).map(
      (a) => [a.itemId, a.status],
    ),
  );

  const distance = formatDistance(
    travel.totalTravelDistanceMeters,
  );

  const title =
    day.title?.trim() || `Ngày ${dayNumber}`;

  // ====================================================
  // BẮT ĐẦU NGÀY DU LỊCH
  // ====================================================

  async function executeBeginDay() {
    if (
      starting ||
      blocked ||
      status !== 'NOT_STARTED'
    ) {
      return;
    }

    setStarting(true);

    try {
      await tripFlowApi.startTripDay(
        overview.planId,
        dayNumber,
      );

      navigate(liveUrl);
    } catch (e) {
      showNotice(errorMessage(e));

      try {
        const latest =
          await tripFlowApi.tripProgress(
            overview.planId,
          );

        setProgress(latest);
      } catch {
        setProgress(null);
      }
    } finally {
      setStarting(false);
    }
  }

  function beginDay() {
    if (
      starting ||
      status === 'COMPLETED'
    ) {
      return;
    }

    if (blocked) {
      showNotice(blocked);
      return;
    }

    if (status === 'IN_PROGRESS') {
      navigate(liveUrl);
      return;
    }

    if (
      day.visitDate &&
      day.visitDate > localDate()
    ) {
      setEarly(true);
      return;
    }

    void executeBeginDay();
  }

  // ====================================================
  // CHIA SẺ LỊCH TRÌNH
  // ====================================================

  async function shareDay() {
    const title =
      `${overview.itineraryTitle} — Ngày ${dayNumber}`;

    const text = [
      title,

      `Ngày tham quan: ${formatDate(day.visitDate)}`,

      ...groups
        .filter((g) => g.items.length)
        .flatMap((g) => [
          g.title,

          ...g.items.map(
            (a) =>
              `${slot(a)}: ${a.placeName}`,
          ),
        ]),

      travelText(travel),

      `Chi phí dự kiến: ${formatMoney(
        day.estimatedCost,
        overview.currency,
      )}`,
    ].join('\n');

    try {
      if (navigator.share) {
        await navigator.share({
          title,
          text,
        });
      } else if (
        navigator.clipboard?.writeText
      ) {
        await navigator.clipboard.writeText(text);

        showNotice(
          'Đã sao chép nội dung lịch trình ngày.',
        );
      } else {
        showNotice(
          'Trình duyệt không hỗ trợ chia sẻ hoặc sao chép.',
        );
      }
    } catch (e) {
      if (
        !(
          e instanceof DOMException &&
          e.name === 'AbortError'
        )
      ) {
        showNotice(
          'Không thể chia sẻ nội dung lúc này.',
        );
      }
    }
  }

  // ====================================================
  // GIAO DIỆN
  // ====================================================

  return (
    <>
      <PageBar
        title="Chi tiết lịch trình"
        subtitle={overview.destination}
        backTo={overviewUrl}
        actions={
          <BarIconButton
            icon="share"
            label="Chia sẻ lịch trình ngày"
            onClick={() => void shareDay()}
          />
        }
      />

      <div className="space-y-4 break-words text-sm text-slate-800">
        {/* Thông tin tổng quan ngày */}

        <header className="space-y-3 rounded-2xl bg-cyan-50 p-5 text-cyan-950">
          <p className="text-xs font-semibold">
            Lịch trình · Phiên bản{' '}
            {overview.versionNumber}
          </p>

          <h1 className="text-xl font-extrabold">
            {/^Ngày\s+\d+/i.test(title)
              ? title
              : `Ngày ${dayNumber} · ${title}`}
          </h1>

          <p>
            {formatDate(day.visitDate)} ·{' '}
            {overview.destination}
          </p>

          <p className="font-semibold">
            {travel.scheduledCount} điểm đã xếp giờ

            {travel.unscheduledCount > 0 &&
              ` · ${travel.unscheduledCount} điểm chờ`}
          </p>

          <div className="rounded-xl bg-white p-3">
            <p className="font-bold">
              {travelText(travel)}
            </p>

            {distance && (
              <p>
                Quãng đường giữa các điểm đã
                xếp giờ · {distance}
              </p>
            )}

            <p className="mt-2 text-xs text-slate-600">
              Chi phí ngày ·{' '}
              {formatMoney(
                day.estimatedCost,
                overview.currency,
              )}
            </p>

            <p className="text-xs text-slate-600">
              Tổng chuyến đi ·{' '}
              {formatMoney(
                overview.totalEstimatedCost,
                overview.currency,
              )}
            </p>
          </div>
        </header>

        {/* Điều hướng giữa các ngày */}

        <nav
          aria-label="Chọn ngày tham quan"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {days.map((d) => (
            <Link
              key={d.dayId}
              to={dayUrl(d.dayNumber)}
              replace
              aria-current={
                d.dayNumber === dayNumber
                  ? 'page'
                  : undefined
              }
              className={
                (d.dayNumber === dayNumber
                  ? primary
                  : secondary) + ' shrink-0'
              }
            >
              Ngày {d.dayNumber}

              {hasDayWarning(d, areas) && (
                <Icon name="warning" />
              )}
            </Link>
          ))}
        </nav>

        {saved && (
          <p
            role="status"
            className="font-bold text-emerald-700"
          >
            Đã cập nhật lịch trình và cảnh báo.
          </p>
        )}

        {/* Cảnh báo phân bổ địa điểm */}

        <DayWarnings
          day={day}
          travel={travel}
          areas={areas}
          days={days}
          editable={editable}
          overviewUrl={overviewUrl}
          dayUrl={dayUrl}
        />

        {/* Không sửa lịch khi chưa lấy đủ trạng thái */}

        {incomplete && (
          <div className={warning}>
            Chưa lấy đủ trạng thái chuyến đi.
            Bạn vẫn có thể xem lịch trình.{' '}

            <button
              type="button"
              className={secondary}
              onClick={() => reload()}
            >
              Thử tải lại
            </button>
          </div>
        )}

        {/* Cảnh báo thời tiết */}

        <WeatherWarnings
          itineraryId={overview.itineraryId}
          day={day}
          allowed={allowedDays}
          editable={editable && !starting}
          applied={() => reload(true)}
        />

        {/* Danh sách hoạt động */}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">
            Các hoạt động trong ngày
          </h2>

          <span>
            {day.activities.length} hoạt động
          </span>
        </div>

        {!day.activities.length && (
          <p className={card + ' text-center'}>
            Ngày này chưa có hoạt động được sắp xếp.
          </p>
        )}

        {groups.map(
          (g) =>
            g.items.length > 0 && (
              <section
                key={g.title}
                className="space-y-3"
              >
                <h3
                  className={
                    g.scheduled
                      ? 'font-bold text-cyan-900'
                      : 'font-bold text-amber-900'
                  }
                >
                  {g.title} · {g.items.length}
                </h3>

                {g.title === 'Điểm chờ xếp giờ' && (
                  <div className={warning}>
                    Các điểm dưới đây vẫn được giữ
                    trong lịch trình nhưng chưa được
                    tính vào tuyến đã xếp giờ.

                    {editable && (
                      <p className="mt-2">
                        <Link
                          className="font-bold underline"
                          to={overviewUrl}
                        >
                          Về tổng quan để xếp giờ
                        </Link>
                      </p>
                    )}
                  </div>
                )}

                <ol className="space-y-3">
                  {g.items.map((a, i) => (
                    <ActivityCard
                      key={a.itemId}
                      activity={a}
                      index={i}
                      fromPrevious={
                        g.scheduled && i > 0
                      }
                      currency={overview.currency}
                      status={execution.get(
                        a.itemId,
                      )}
                      hidden={hidden}
                    />
                  ))}
                </ol>
              </section>
            ),
        )}

        <p className="rounded-xl bg-slate-100 p-3 text-xs leading-5 text-slate-600">
          Thời gian, khoảng cách di chuyển và chi
          phí là các giá trị ước tính. Tổng di chuyển
          chỉ tính giữa những điểm đã xếp giờ.
        </p>

        {/* Bắt đầu hoặc tiếp tục ngày tham quan */}

        <section className={card + ' space-y-3'}>
          <h3 className="flex items-center gap-2 font-extrabold">
            <Icon
              name={
                status === 'COMPLETED'
                  ? 'check_circle'
                  : 'navigation'
              }
            />

            {status === 'COMPLETED'
              ? `Đã hoàn thành Ngày ${dayNumber}`
              : status === 'IN_PROGRESS'
                ? `Tiếp tục hành trình Ngày ${dayNumber}`
                : `Bắt đầu chuyến đi — Ngày ${dayNumber}`}
          </h3>

          {status === 'COMPLETED' ? (
            <p className="font-semibold text-emerald-700">
              Tiến độ của ngày đã được lưu vào
              tài khoản.
            </p>
          ) : (
            <>
              {travel.unscheduledCount > 0 && (
                <p className={warning}>
                  Ngày này còn{' '}
                  {travel.unscheduledCount} điểm
                  chưa xếp giờ. Hãy kiểm tra lại
                  lịch trước khi bắt đầu.
                </p>
              )}

              <button
                type="button"
                onClick={beginDay}
                className={primary + ' w-full'}
                disabled={
                  starting ||
                  !!blocked ||
                  (status !== 'NOT_STARTED' &&
                    status !== 'IN_PROGRESS')
                }
              >
                <Icon
                  name={
                    starting
                      ? 'hourglass_empty'
                      : blocked
                        ? 'lock'
                        : 'navigation'
                  }
                />

                {starting
                  ? 'Đang bắt đầu ngày...'
                  : status === 'IN_PROGRESS'
                    ? 'Tiếp tục chỉ đường Goong Maps'
                    : `Bắt đầu chuyến đi — Ngày ${dayNumber}`}
              </button>

              {blocked && (
                <p
                  role="status"
                  className="text-xs font-semibold text-amber-800"
                >
                  {blocked}
                </p>
              )}

              <p className="text-xs text-slate-600">
                Chỉ đường sử dụng Goong Maps.
                GPS cần quyền vị trí và kết nối
                HTTPS hoặc localhost.
              </p>
            </>
          )}
        </section>

        {/* Ngày trước và ngày tiếp theo */}

        <div className="flex flex-wrap gap-2">
          {previous && (
            <Link
              to={dayUrl(previous.dayNumber)}
              className={secondary + ' flex-1'}
            >
              <Icon name="chevron_left" />

              Ngày trước
            </Link>
          )}

          <Link
            to={
              next
                ? dayUrl(next.dayNumber)
                : overviewUrl
            }
            className={primary + ' flex-1'}
          >
            {next
              ? 'Ngày tiếp theo'
              : 'Về tổng quan'}

            <Icon name="arrow_forward" />
          </Link>
        </div>
      </div>

      {/* Xác nhận bắt đầu chuyến đi sớm */}

      {early && (
        <ConfirmDialog
          title={
            dayNumber === 1
              ? 'Bắt đầu chuyến đi sớm?'
              : `Bắt đầu Ngày ${dayNumber} sớm?`
          }
          message={
            dayNumber === 1
              ? `Dự kiến khởi hành ngày ${formatDate(day.visitDate)}. Nếu bắt đầu ngay hôm nay, lịch sẽ chuyển sang ${formatDate(localDate())} – ${formatDate(localDate(Math.max(0, days.length - 1)))}.`
              : `Ngày ${dayNumber} dự kiến vào ${formatDate(day.visitDate)}. Bạn có muốn bắt đầu ngay hôm nay?`
          }
          confirmLabel="Bắt đầu ngay"
          cancelLabel="Hủy"
          onConfirm={() => void executeBeginDay()}
          onClose={() => setEarly(false)}
        />
      )}

      <NoticeToast message={notice} />
    </>
  );
}

// ======================================================
// TẢI DỮ LIỆU TỪ BACKEND
// ======================================================

function DetailLoader({
                        planId,
                        dayNumber,
                      }: {
  planId: number;
  dayNumber: number;
}) {
  const validPlan =
    Number.isSafeInteger(planId) &&
    planId > 0;

  const valid =
    validPlan &&
    Number.isSafeInteger(dayNumber) &&
    dayNumber > 0;

  const overviewUrl = validPlan
    ? `${CLIENT_ROUTES.ITINERARY}?planId=${planId}`
    : CLIENT_ROUTES.TRIPS;

  const [data, setData] =
    useState<Data | null>(null);

  const [error, setError] = useState('');

  const [revision, setRevision] =
    useState(0);

  const [saved, setSaved] =
    useState(false);

  function reload(changed = false) {
    setData(null);
    setError('');

    if (changed) {
      setSaved(true);
    }

    setRevision((n) => n + 1);
  }

  useEffect(() => {
    if (!valid) return;

    let active = true;

    Promise.all([
      tripFlowApi.overview(planId),

      tripFlowApi
        .plan(planId)
        .catch(() => null),

      tripFlowApi
        .tripProgress(planId)
        .catch(() => null),
    ])
      .then(([overview, plan, progress]) => {
        if (!active) return;

        if (overview.planId !== planId) {
          throw new Error(
            'Lịch trình không thuộc kế hoạch đã chọn.',
          );
        }

        setData({
          overview,
          plan,
          progress,
        });
      })
      .catch((e) => {
        if (!active) return;

        setError(
          e instanceof ClientApiError &&
          e.status === 404
            ? 'Không tìm thấy lịch trình đang hoạt động.'
            : errorMessage(e),
        );
      });

    return () => {
      active = false;
    };
  }, [valid, planId, revision]);

  return (
    <div className="mx-auto max-w-3xl pb-28 md:pb-4">
      {valid && data ? (
        <DetailView
          data={data}
          dayNumber={dayNumber}
          overviewUrl={overviewUrl}
          reload={reload}
          saved={saved}
        />
      ) : (
        <>
          <PageBar
            title="Chi tiết lịch trình"
            backTo={overviewUrl}
          />

          {!valid || error ? (
            <div
              className={card + ' space-y-3'}
              role="alert"
            >
              <p>
                {!valid
                  ? 'Thiếu mã kế hoạch hoặc số ngày hợp lệ.'
                  : error}
              </p>

              {saved && (
                <p>
                  Thay đổi đã được lưu. Hãy tải
                  lại để xem lịch mới.
                </p>
              )}

              {valid && (
                <button
                  type="button"
                  className={secondary}
                  onClick={() => reload()}
                >
                  Thử lại
                </button>
              )}

              <Link
                className={primary}
                to={overviewUrl}
              >
                Về tổng quan
              </Link>
            </div>
          ) : (
            <p
              className={card + ' text-center'}
              role="status"
            >
              Đang tải lịch trình...
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ======================================================
// COMPONENT CHÍNH
// ======================================================

export default function ItineraryDetailPage() {
  const { day } = useParams<{
    day: string;
  }>();

  const [params] = useSearchParams();

  const planId = Number(
    params.get('planId'),
  );

  const dayNumber = Number(day);

  return (
    <DetailLoader
      key={`${planId}-${dayNumber}`}
      planId={planId}
      dayNumber={dayNumber}
    />
  );
}