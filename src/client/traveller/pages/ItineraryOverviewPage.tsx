import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';

import {
  useGpsTracker,
  type GpsTracker,
} from '@/client/traveller/navigation/useGpsTracker';
import { Icon } from '@/shared/components';
import { clientRequest, ClientApiError, errorMessage } from '@/client/api/http';
import {
  tripFlowApi,
  type ItineraryOverview,
  type ItineraryOverviewDay,
  type ItineraryActivity,
  type PlanStatus,
  type TripFeedbackResponse,
} from '@/client/api/tripFlowApi';
import { placesApi } from '@/client/api/placesApi';
import { referenceApi } from '@/client/api/referenceApi';
import type { PlaceSummary } from '@/client/api/types';
import { CLIENT_ROUTES, itineraryDayPath, liveMapPath } from '@/client/routePaths';
import { useClientAuth } from '@/client/auth/clientAuthContext';
import {
  DAILY_TRAVEL_WARNING,
  FAR_TRAVEL_MINUTES,
  hasTimeSlot,
  summarizeDayTravel,
} from '@/client/traveller/dayTravel';
import DailyItineraryMap from '@/client/traveller/components/DailyItineraryMap';

import type { GoongVehicle } from '@/client/api/tripFlowApi';

import PageBar from '@/client/ui/PageBar';
import { ConfirmDialog, NoticeToast } from '@/client/ui/Overlay';
import { useNotice } from '@/client/ui/useNotice';
import Avatar from '@/client/traveller/components/Avatar';
import PlaceHighlightList, {
  type PlaceHighlight,
} from '@/client/traveller/components/PlaceHighlightList';
import TripFeedbackModal from '@/client/traveller/components/TripFeedbackModal';
import { weatherApi, type DailyForecast, type HourlyForecast } from '@/client/api/weatherApi';
import { weatherIconName } from '@/client/weather/weatherIcons';

/** Thời gian chờ trước khi tự hiện modal đánh giá chuyến đi */
const FEEDBACK_PROMPT_DELAY_MS = 1_000;
// Danh sách địa điểm nổi bật cạnh tên chuyến đi — cố định tối đa 5 địa điểm.
const MAX_PLACE_HIGHLIGHTS = 5;

function formatTravelDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  if (hours === 0) {
    return `${remaining} phút`;
  }

  return remaining === 0
    ? `${hours} giờ`
    : `${hours} giờ ${remaining} phút`;
}
function formatTravelDistance(meters: number) {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }

  return `${(meters / 1000).toLocaleString('vi-VN', {
    maximumFractionDigits: 1,
  })} km`;
}

const currencyFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

function formatMoney(value: number | null | undefined, currency: string) {
  if (value === null || value === undefined) {
    return 'Chưa ước tính';
  }

  return `${currencyFormatter.format(value)} ${currency}`;
}

function formatDate(value: string) {
  const parts = value?.split('-') ?? [];

  if (parts.length !== 3) {
    return value || 'Chưa cập nhật';
  }

  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/** Ngày hôm nay theo giờ máy (YYYY-MM-DD) để so sánh bắt đầu chuyến đi sớm. */
function todayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Cộng thêm số ngày vào chuỗi YYYY-MM-DD để hiển thị khoảng ngày mới sau khi tịnh tiến. */
function addDaysIso(iso: string, offsetDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + offsetDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatTime(value: string | null) {
  return value ? value.slice(0, 5) : '--:--';
}

/** Dự báo của giờ gần nhất với giờ bắt đầu hoạt động (vd: 10:33 → khớp giờ 11:00). */
function findHourlyForecast(
  hours: HourlyForecast[],
  startTime: string | null,
): HourlyForecast | null {
  if (!startTime) return null;
  const [h, m] = startTime.split(':').map(Number);
  if (Number.isNaN(h)) return null;
  const roundedHour = (h + (m >= 30 ? 1 : 0)) % 24;
  return hours.find((item) => Number(item.time.slice(0, 2)) === roundedHour) ?? null;
}

/** Tự gợi ý khung giờ nối tiếp sau hoạt động cuối cùng trong ngày (mặc định 09:00 – 11:00). */
function suggestNextSlot(day: ItineraryOverviewDay): { start: string; end: string } {
  const toMin = (hhmm: string | null) => {
    if (!hhmm) return null;
    const [h, m] = hhmm.slice(0, 5).split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  };
  const fmt = (mins: number) =>
    `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

  const ends = day.activities
    .map((a) => toMin(a.endTime) ?? toMin(a.startTime))
    .filter((v): v is number => v !== null);
  if (ends.length === 0) return { start: '09:00', end: '11:00' };
  const startMin = Math.min(Math.max(...ends) + 30, 21 * 60);
  const endMin = Math.min(startMin + 120, 23 * 60 + 30);
  return { start: fmt(startMin), end: fmt(endMin) };
}

const STATUS_LABELS: Record<PlanStatus, string> = {
  DRAFT: 'Bản nháp',
  PLANNED: 'Đã lên kế hoạch',
  IN_PROGRESS: 'Đang diễn ra',
  COMPLETED: 'Đã hoàn thành',
  CANCELLED: 'Đã hủy',
};

function SummaryCard({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    /* Hiệu ứng nâng nhẹ thẻ thống kê + phóng nhẹ icon khi di chuột */
    <div className="group flex min-w-0 items-start gap-3 rounded-2xl border border-[#E2EAEA] bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B2D9DD] hover:shadow-[0_8px_22px_rgba(8,47,73,0.07)] sm:p-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E9F5F7] text-[#0891B2] transition-transform duration-200 group-hover:scale-110">
        <Icon name={icon} className="text-[22px]" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#61757A]">{label}</p>
        <p className="mt-1 break-words text-base font-extrabold tracking-tight text-[#122E40] sm:text-lg">
          {value}
        </p>
      </div>
    </div>
  );
}

function BudgetCard({
                      total,
                      budget,
                      currency,
                    }: {
  total: number;
  budget: number | null | undefined;
  currency: string;
}) {
  const difference = budget == null ? null : budget - total;
  const percent = budget != null && budget > 0 ? (total / budget) * 100 : null;
  const overBudget = difference != null && difference < 0;
  return (
    <section className="rounded-[24px] border border-[#E2EAEA] bg-white p-5 shadow-[0_6px_24px_rgba(8,47,73,0.04)]">
      <div className="flex items-center gap-2 text-[#163142]">
        <Icon name="account_balance_wallet" className="text-[22px] text-[#0891B2]" />
        <h3 className="text-base font-extrabold">Ngân sách chuyến đi</h3>
      </div>
      <p className="mt-5 text-xs font-medium text-[#61757A]">Tổng chi phí dự kiến</p>
      <p className="mt-1 break-words text-2xl font-extrabold tracking-tight text-[#122E40]">
        {formatMoney(total, currency)}
      </p>
      <div className="mt-4 flex items-center justify-between gap-3 text-xs text-[#61757A]">
        <span>Ngân sách kế hoạch</span>
        <strong className="text-right text-[#163142]">{formatMoney(budget, currency)}</strong>
      </div>
      {percent !== null && (
        <div className="mt-3">
          <div
            className="h-2.5 overflow-hidden rounded-full bg-[#EAF1F1]"
            role="progressbar"
            aria-label="Tỷ lệ ngân sách dự kiến"
            aria-valuenow={Math.min(100, Math.max(0, percent))}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuetext={`${Math.round(percent)}% ngân sách`}
          >
            {/* Thanh tiến độ ngân sách chạy mượt theo tỷ lệ chi phí dự kiến */}
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${overBudget ? 'bg-[#C66B42]' : 'bg-[#0891B2]'}`}
              style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[#61757A]">{Math.round(percent)}% ngân sách dự kiến</p>
        </div>
      )}
      {difference !== null && (
        <div
          className={`mt-4 rounded-2xl p-4 ${overBudget ? 'bg-[#FFF1EB] text-[#9A472D]' : 'bg-[#ECF7F9] text-[#0E7490]'}`}
        >
          <p className="text-xs font-semibold">
            {overBudget ? 'Vượt ngân sách dự kiến' : 'Còn lại so với ngân sách'}
          </p>
          <p className="mt-1 break-words text-lg font-extrabold">
            {formatMoney(Math.abs(difference), currency)}
          </p>
        </div>
      )}
      <p className="mt-4 text-xs leading-5 text-[#61757A]">
        Chi phí chỉ là ước tính; có thể chưa bao gồm lưu trú, ăn uống, đi lại và các dịch vụ chưa có
        giá.
      </p>
    </section>
  );
}

// Hiển thị từng hoạt động theo timeline, không thay đổi dữ liệu Backend.
function DayCard({
                   day,
                   planId,
                   currency,
                   vehicle,
                   gps,
                   dailyForecast,
                   hourlyForecast,
                   dayExecutionStatus,
                   starting,
                   canStart,
                   startLocked,
                   onStart,
                   onEdit,
                   onAdd,
                 }: {
  day: ItineraryOverviewDay;
  planId: number;
  currency: string;
  vehicle?: GoongVehicle | null;
  gps: GpsTracker;
  dailyForecast?: DailyForecast[];
  hourlyForecast?: HourlyForecast[];
  dayExecutionStatus?: string;
  starting?: boolean;
  canStart?: boolean;
  startLocked?: boolean;
  onStart?: () => void;
  onEdit?: (activity: ItineraryActivity, mode: EditMode) => void;
  onAdd?: () => void;
}) {
  const todayForecast = dailyForecast?.find((item) => item.date === day.visitDate) ?? null;
  const todayHours = (hourlyForecast ?? []).filter((item) => item.date === day.visitDate);
  const activities = [...day.activities].sort((a, b) => a.itemOrder - b.itemOrder);
  const {
    scheduled,
    totalTravelMinutes,
    totalTravelDistanceMeters,
    legCount,
    knownLegCount,
    longTravelCount,
    unscheduledCount,
  } = useMemo(() => summarizeDayTravel(day.activities), [day.activities]);

  const hasDailyWarning =
    totalTravelMinutes > DAILY_TRAVEL_WARNING ||
    longTravelCount > 0 ||
    unscheduledCount > 0 ||
    Boolean(day.notes);
  const detailUrl = `${itineraryDayPath(day.dayNumber)}?planId=${planId}`;
  return (
    <section
      id={`itinerary-day-${day.dayId}`}
      className="min-w-0 scroll-mt-24 rounded-[24px] border border-[#E2EAEA] bg-white shadow-[0_6px_26px_rgba(8,47,73,0.04)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E9EFEF] px-5 py-5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#0E7490] text-white">
            <span className="text-[9px] font-semibold uppercase tracking-widest text-[#C0EAEF]">
              Ngày
            </span>
            <span className="text-xl font-extrabold leading-6">
              {String(day.dayNumber).padStart(2, '0')}
            </span>
          </span>
          <div className="min-w-0">
            <h3 className="break-words text-lg font-extrabold tracking-tight text-[#163142]">
              {day.title || `Ngày ${day.dayNumber}`}
            </h3>
            <p className="mt-1 text-xs text-[#61757A]">
              {formatDate(day.visitDate)} · {scheduled.length} điểm đã xếp giờ
              {unscheduledCount > 0 && ` · ${unscheduledCount} điểm chờ`}
            </p>

            {legCount > 0 && (
              <p
                className={`mt-1 flex flex-wrap items-center gap-1 text-xs font-semibold ${
                  totalTravelMinutes > DAILY_TRAVEL_WARNING ? 'text-amber-700' : 'text-[#0891B2]'
                }`}
              >
                <Icon name="directions_car" className="text-[16px]" />
                {knownLegCount === 0
                  ? 'Chưa đủ dữ liệu để tính thời gian di chuyển'
                  : knownLegCount < legCount
                    ? `Đã tính ${formatTravelDuration(totalTravelMinutes)} cho ${knownLegCount}/${legCount} chặng`
                    : `Di chuyển dự kiến ${formatTravelDuration(totalTravelMinutes)}`}
                {totalTravelDistanceMeters != null && ` · ${formatTravelDistance(totalTravelDistanceMeters)}`}
              </p>
            )}
          </div>
        </div>
        <div className="text-right">
          {todayForecast && (
            <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#D6EDEF] bg-[#F4FBFB] px-3 py-1.5 text-xs font-bold text-[#0E7490]">
              <Icon
                name={weatherIconName(todayForecast.weatherCode)}
                filled
                className="text-[18px] text-[#3B6FD8]"
              />
              {todayForecast.temperatureMax !== null
                ? `${Math.round(todayForecast.temperatureMax)}°`
                : '--'}
              {' / '}
              {todayForecast.temperatureMin !== null
                ? `${Math.round(todayForecast.temperatureMin)}°`
                : '--'}
            </span>
          )}
          <p className="text-xs text-[#61757A]">Chi phí dự kiến</p>
          <p className="mt-1 text-sm font-extrabold text-[#0891B2]">
            {formatMoney(day.estimatedCost, currency)}
          </p>
        </div>
      </header>
      {hasDailyWarning && (
        <div
          role="status"
          className="mx-5 mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:mx-6"
        >
          <div className="flex items-start gap-2">
            <Icon
              name="warning"
              className="mt-0.5 shrink-0 text-[22px] text-amber-600"
            />

            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-extrabold text-amber-900">
                Lưu ý về lịch trình ngày {day.dayNumber}
              </h4>

              <div className="mt-2 space-y-2 text-xs leading-5 text-amber-800">

                {!day.notes &&
                  totalTravelMinutes > DAILY_TRAVEL_WARNING && (
                    <p>
                      {knownLegCount < legCount ? 'Thời gian di chuyển ít nhất ' : 'Tổng thời gian di chuyển dự kiến là '}
                      <strong>
                        {formatTravelDuration(totalTravelMinutes)}
                      </strong>
                      . Bạn nên cân nhắc chuyển các địa điểm xa
                      sang ngày khác.
                    </p>
                  )}

                {longTravelCount > 0 && (
                  <p>
                    Có {longTravelCount} chặng di chuyển dài
                    hơn {FAR_TRAVEL_MINUTES} phút.
                  </p>
                )}

                {!day.notes && unscheduledCount > 0 && (
                  <p>
                    Có {unscheduledCount} địa điểm chưa có khung
                    giờ phù hợp. Hãy sử dụng chức năng đổi giờ
                    hoặc hoán đổi hoạt động để điều chỉnh.
                  </p>
                )}

                {day.notes && (
                  <p className="whitespace-pre-line">
                    {day.notes}
                  </p>
                )}

              </div>

              <p className="mt-3 border-t border-amber-200 pt-2 text-xs font-medium text-amber-700">
                Bạn vẫn có thể sử dụng hoặc chỉnh sửa lịch trình này.
              </p>
            </div>
          </div>
        </div>
      )}
      {activities.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
          <Icon name="event_available" className="text-[34px] text-[#8BB2B6]" />
          <p className="text-sm font-bold text-[#163142]">Chưa có hoạt động</p>
          <p className="text-xs text-[#61757A]">Ngày này chưa được sắp xếp địa điểm.</p>
        </div>
      ) : (
        <div className="grid items-start gap-4 p-4 sm:p-5 xl:grid-cols-[minmax(0,1fr)_minmax(300px,42%)]">

          <ol className="order-2 min-w-0 xl:order-1">
            {activities.map((activity, index) => (
              <li
                key={activity.itemId}
                id={`itinerary-activity-${activity.itemId}`}
                className="group/step relative flex scroll-mt-28 gap-3 pb-5 last:pb-0 sm:gap-4"
              >
                {index < activities.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-[15px] top-8 w-px bg-[#D3E8EA]"
                  />
                )}
                {/* Chấm số thứ tự nổi bật & phóng nhẹ khi di chuột vào thẻ hoạt động */}
                <span className="relative z-[1] mt-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#CCE4E6] bg-[#ECF7F9] text-xs font-extrabold text-[#0891B2] ring-4 ring-white transition-all duration-200 group-hover/step:scale-110 group-hover/step:border-[#0E7490] group-hover/step:bg-[#0E7490] group-hover/step:text-white">
                {index + 1}
              </span>
                <div className="min-w-0 flex-1">
                  {hasTimeSlot(activity) && activity.travelTimeMinutes != null &&
                    activity.travelTimeMinutes > 0 && (
                      <div
                        className={`mb-3 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs ${
                          activity.travelTimeMinutes > FAR_TRAVEL_MINUTES
                            ? 'border border-amber-200 bg-amber-50 text-amber-800'
                            : 'text-[#61757A]'
                        }`}
                      >
                        <Icon
                          name={
                            activity.travelTimeMinutes > FAR_TRAVEL_MINUTES
                              ? 'warning'
                              : 'directions_car'
                          }
                          className={`text-[18px] ${
                            activity.travelTimeMinutes > FAR_TRAVEL_MINUTES
                              ? 'text-amber-600'
                              : 'text-[#0891B2]'
                          }`}
                        />

                        <span>
  Di chuyển dự kiến ·{' '}

                          <strong>
    {formatTravelDuration(activity.travelTimeMinutes)}
  </strong>

                          {activity.travelDistanceMeters != null && (
                            <>
                              {' · '}
                              <strong>
                                {formatTravelDistance(
                                  activity.travelDistanceMeters
                                )}
                              </strong>
                            </>
                          )}

                          {activity.transportModeName
                            ? ` · ${activity.transportModeName}`
                            : ''}
</span>

                        {activity.travelTimeMinutes > FAR_TRAVEL_MINUTES && (
                          <span className="rounded-md bg-amber-100 px-2 py-1 font-bold text-amber-800">
          Chặng di chuyển dài
        </span>
                        )}
                      </div>
                    )}
                  {/* Thẻ hoạt động có hiệu ứng nâng nhẹ + ảnh địa điểm zoom mượt khi hover */}
                  <div className="rounded-2xl border border-[#E5EDED] bg-[#FCFDFD] p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#9FD4DB] hover:bg-white hover:shadow-[0_10px_24px_rgba(8,47,73,0.07)] sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold tabular-nums ${
                          !activity.startTime || !activity.endTime
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-[#E8F4F6] text-[#0E7490]'
                        }`}
                      >
  <Icon
    name={
      !activity.startTime || !activity.endTime
        ? 'warning'
        : 'schedule'
    }
    className="text-[16px]"
  />

                        {activity.startTime && activity.endTime
                          ? `${formatTime(activity.startTime)} – ${formatTime(activity.endTime)}`
                          : 'Chưa có khung giờ phù hợp'}
</span>

                        {(() => {
                          const hourForecast = findHourlyForecast(todayHours, activity.startTime);
                          if (!hourForecast) return null;
                          return (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-[#F4FBFB] px-2.5 py-1.5 text-xs font-bold text-[#0E7490]">
                            <Icon
                              name={weatherIconName(hourForecast.weatherCode)}
                              filled
                              className="text-[16px] text-[#3B6FD8]"
                            />
                              {hourForecast.temperature !== null
                                ? `${Math.round(hourForecast.temperature)}°`
                                : '--'}
                          </span>
                          );
                        })()}
                      </div>
                      <span className="text-xs font-bold text-[#163142]">
                      {formatMoney(activity.estimatedCost, currency)}
                    </span>
                    </div>
                    <div className="mt-3 flex items-start gap-3.5">
                      {/* Ảnh thumbnail địa điểm bo góc kèm hiệu ứng phóng nhẹ khi hover thẻ */}
                      <div className="h-[68px] w-[68px] shrink-0 overflow-hidden rounded-xl border border-[#E2EAEA] bg-[#E8F5F7]">
                        {activity.imageUrl ? (
                          <img
                            src={activity.imageUrl}
                            alt={activity.placeName}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover/step:scale-108"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[#0891B2]">
                          <Icon name="place" className="text-[28px]" />
                        </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="break-words text-base font-extrabold leading-snug tracking-tight text-[#163142] transition-colors group-hover/step:text-[#0E7490] sm:text-lg">
                          {activity.placeName}
                        </h4>
                        {activity.placeAddress && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-[#61757A]">
                            <Icon
                              name="location_on"
                              className="mt-0.5 shrink-0 text-[16px] text-[#0891B2]"
                            />
                            <span>{activity.placeAddress}</span>
                          </p>
                        )}
                      </div>
                    </div>
                    {activity.notes && (
                      <div
                        className={`mt-3 flex items-start gap-2 rounded-xl p-3 text-xs leading-5 ${
                          activity.notes.includes('[Cảnh báo lịch trình]')
                            ? 'border border-amber-200 bg-amber-50 text-amber-800'
                            : 'bg-[#F0F5F5] text-[#506775]'
                        }`}
                      >
                        <Icon
                          name={
                            activity.notes.includes('[Cảnh báo lịch trình]')
                              ? 'warning'
                              : 'info'
                          }
                          className="mt-0.5 shrink-0 text-[18px]"
                        />

                        <p className="whitespace-pre-line">
                          {activity.notes
                            .replace('[Cảnh báo lịch trình]', '')
                            .trim()}
                        </p>
                      </div>
                    )}
                    {onEdit && activity.status === 'PLANNED' && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E5EDED] pt-3">
                        {(
                          [
                            { mode: 'time', icon: 'schedule', label: 'Đổi giờ' },
                            { mode: 'replace', icon: 'edit_location_alt', label: 'Thay địa điểm' },
                            { mode: 'swap', icon: 'swap_horiz', label: 'Hoán đổi' },
                          ] as const
                        ).map((action) => (
                          <button
                            key={action.mode}
                            type="button"
                            onClick={() => onEdit(activity, action.mode)}
                            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DBE8EA] bg-white px-3 py-2 text-xs font-semibold text-[#0E7490] transition-all duration-150 hover:border-[#0891B2] hover:bg-[#E9F6F8] active:scale-95 focus-visible:outline-2 focus-visible:outline-[#0891B2]"
                          >
                            <Icon name={action.icon} className="text-[17px]" />
                            {action.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {/* Bản đồ riêng của từng ngày */}
          {/* Bản đồ riêng của từng ngày - trượt theo khi cuộn */}
          <div className="order-1 min-w-0 self-start xl:sticky xl:top-24 xl:order-2">
            {unscheduledCount > 0 && (
              <p className="mb-2 text-xs text-[#61757A]">
                Tuyến trên bản đồ chỉ gồm những điểm đã xếp giờ.
              </p>
            )}
            {scheduled.length > 0 && (
              <DailyItineraryMap
                dayNumber={day.dayNumber}
                activities={scheduled}
                vehicle={vehicle}
                gps={gps}
              />
            )}
          </div>

        </div>
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E9EFEF] px-5 py-3 sm:px-6">
        {/* Nút thêm địa điểm trực tiếp vào ngày này (chỉ hiện khi kế hoạch còn quyền chỉnh sửa) */}
        {onAdd ? (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#B2D9DD] bg-white px-4 py-3 text-sm font-bold text-[#0E7490] transition-all hover:border-[#0891B2] hover:bg-[#ECF7F9] active:scale-95 sm:w-auto"
          >
            <Icon name="add_location_alt" className="text-[19px]" />
            Thêm địa điểm
          </button>
        ) : (
          <span />
        )}
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {/* Nút bắt đầu / tiếp tục chuyến đi theo ngày ngay tại tổng quan lịch trình */}
          {canStart &&
            onStart &&
            activities.length > 0 &&
            (dayExecutionStatus === 'COMPLETED' ? (
              <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#E3F6E5] px-4 py-3 text-sm font-bold text-[#23793A] sm:w-auto">
                <Icon name="check_circle" className="text-[18px]" />
                Đã hoàn thành ngày {day.dayNumber}
              </span>
            ) : (
              <button
                type="button"
                disabled={starting}
                onClick={onStart}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-bold transition-all active:scale-95 disabled:cursor-wait disabled:opacity-60 sm:w-auto ${
                  startLocked && dayExecutionStatus !== 'IN_PROGRESS'
                    ? 'border border-[#D7E3E5] bg-[#F1F5F6] text-[#647B84] hover:bg-[#E7EFF1]'
                    : 'bg-[#0E7490] text-white hover:bg-[#0891B2]'
                }`}
              >
                <Icon
                  name={startLocked && dayExecutionStatus !== 'IN_PROGRESS' ? 'lock' : 'navigation'}
                  className="text-[18px]"
                />
                {starting
                  ? 'Đang mở...'
                  : dayExecutionStatus === 'IN_PROGRESS'
                    ? `Tiếp tục ngày ${day.dayNumber}`
                    : `Bắt đầu chuyến đi — Ngày ${day.dayNumber}`}
              </button>
            ))}
          <Link
            to={detailUrl}
            /* Hiệu ứng nhấn nhún + mũi tên trượt nhẹ sang phải khi di chuột */
            className="group flex w-full items-center justify-between gap-3 rounded-xl bg-[#F0F7F7] px-4 py-3 text-sm font-bold text-[#0E7490] transition-all duration-150 hover:bg-[#DCF1F3] active:scale-95 sm:w-auto sm:min-w-[200px]"
          >
            <span className="flex items-center gap-2">
              <Icon name="map" className="text-[19px]" />
              Xem chi tiết ngày {day.dayNumber}
            </span>
            <Icon
              name="arrow_forward"
              className="text-[19px] transition-transform duration-200 group-hover:translate-x-1"
            />
          </Link>
        </div>
      </footer>
    </section>
  );
}

/** Modal thêm địa điểm trực tiếp vào một ngày trong lịch trình (gọi POST /api/itinerary-days/{dayId}/items). */
function AddActivityModal({
                            overview,
                            day,
                            provinceCodes,
                            onClose,
                            onSaved,
                          }: {
  overview: ItineraryOverview;
  day: ItineraryOverviewDay;
  provinceCodes: string[] | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const initialSlot = useMemo(() => suggestNextSlot(day), [day]);
  const [start, setStart] = useState(initialSlot.start);
  const [end, setEnd] = useState(initialSlot.end);
  const [keyword, setKeyword] = useState('');
  const [province, setProvince] = useState<string | null>(null);
  const [provinceOptions, setProvinceOptions] = useState<{ code: string; name: string }[]>([]);
  const [provinceLoading, setProvinceLoading] = useState(true);
  const [provinceError, setProvinceError] = useState('');
  const [results, setResults] = useState<PlaceSummary[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<PlaceSummary | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const usedIds = useMemo(
    () => new Set(overview.days.flatMap((d) => d.activities.map((a) => a.placeId))),
    [overview],
  );

  useEffect(() => {
    let active = true;
    referenceApi
      .provinces()
      .then((list) => {
        if (!active) return;
        if (provinceCodes?.length) {
          const options = list.filter((item) => provinceCodes.includes(item.code));
          setProvinceOptions(options);
          if (options[0]) setProvince(options[0].code);
          else setProvinceError('Không xác định được tỉnh/thành của chuyến đi.');
          return;
        }
        const destination = overview.destination.trim().toLocaleLowerCase('vi');
        const matched = list.find(
          (p) =>
            p.name.trim().toLocaleLowerCase('vi') === destination ||
            p.code.toLowerCase() === destination,
        );
        if (matched) setProvince(matched.code);
        else setProvinceError('Không xác định được mã tỉnh/thành của chuyến đi.');
      })
      .catch((e) => {
        if (active) setProvinceError(errorMessage(e));
      })
      .finally(() => {
        if (active) setProvinceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [overview.destination, provinceCodes]);

  useEffect(() => {
    if (!province) return;
    let active = true;
    setSearchLoading(true);
    setSearchError('');
    const timer = window.setTimeout(() => {
      const loadAll = async () => {
        const all: PlaceSummary[] = [];
        for (let page = 0; active; page += 1) {
          const result = await placesApi.list({
            province,
            keyword: keyword.trim(),
            page,
            size: 100,
          });
          all.push(...result.items);
          if (result.items.length === 0 || all.length >= result.total) break;
        }
        return all;
      };
      loadAll()
        .then((items) => {
          if (active) setResults(items.filter((p) => !usedIds.has(p.id)));
        })
        .catch((e) => {
          if (active) setSearchError(errorMessage(e));
        })
        .finally(() => {
          if (active) setSearchLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [province, keyword, usedIds]);

  async function save() {
    setSaveError('');
    if (!selectedPlace) {
      setSaveError('Vui lòng chọn một địa điểm để thêm vào ngày.');
      return;
    }
    if (!start || !end) {
      setSaveError('Vui lòng chọn giờ bắt đầu và giờ kết thúc.');
      return;
    }
    if (start >= end) {
      setSaveError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    setSaving(true);
    try {
      await tripFlowApi.addItem(day.dayId, {
        placeId: selectedPlace.id,
        startTime: `${start}:00`,
        endTime: `${end}:00`,
      });
      onSaved();
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-activity-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[26px] bg-white shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-[#E9EFEF] px-6 py-4">
          <div className="min-w-0">
            <h2 id="add-activity-title" className="text-lg font-extrabold text-[#163142]">
              Thêm địa điểm vào Ngày {day.dayNumber}
            </h2>
            <p className="mt-0.5 text-xs text-[#61757A]">
              {formatDate(day.visitDate)} · {overview.destination}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#61757A] hover:bg-[#F0F5F5]"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </header>

        <div className="overflow-y-auto px-6 py-5">
          <div>
            <label htmlFor="add-place-search" className="text-sm font-extrabold text-[#163142]">
              Tìm địa điểm trong chuyến đi
            </label>
            {provinceOptions.length > 1 && (
              <select
                aria-label="Tỉnh/thành thêm địa điểm"
                value={province ?? ''}
                disabled={saving}
                className="mt-2 w-full rounded-xl border border-[#DBE7E9] bg-white p-2 text-sm"
                onChange={(event) => {
                  setProvince(event.target.value);
                  setSelectedPlace(null);
                }}
              >
                {provinceOptions.map((item) => (
                  <option key={item.code} value={item.code}>{item.name}</option>
                ))}
              </select>
            )}
            <div className="relative mt-2.5">
              <Icon
                name="search"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[19px] text-[#61757A]"
              />
              <input
                id="add-place-search"
                type="search"
                value={keyword}
                disabled={saving || provinceLoading}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Nhập tên địa điểm..."
                className="h-11 w-full rounded-xl border border-[#DBE7E9] bg-[#F8FBFB] pl-10 pr-4 text-sm text-[#163142] focus:outline-[#0891B2]"
              />
            </div>

            {provinceError && (
              <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{provinceError}</p>
            )}
            {searchError && (
              <p className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700">{searchError}</p>
            )}

            {provinceLoading || searchLoading ? (
              <p className="mt-3 rounded-xl bg-[#F5F8F8] p-4 text-center text-xs text-[#61757A]">
                Đang tải danh sách địa điểm...
              </p>
            ) : (
              <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
                {results.length === 0 && (
                  <p className="rounded-xl bg-[#F5F8F8] p-4 text-xs text-[#61757A]">
                    Không tìm thấy địa điểm phù hợp. Thử nhập từ khóa khác.
                  </p>
                )}
                {results.map((place) => (
                  <button
                    type="button"
                    key={place.id}
                    disabled={saving}
                    aria-pressed={selectedPlace?.id === place.id}
                    onClick={() => setSelectedPlace(place)}
                    className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                      selectedPlace?.id === place.id
                        ? 'border-[#0891B2] bg-[#ECF7F9]'
                        : 'border-[#E5EDED] hover:bg-[#F5F8F8]'
                    }`}
                  >
                    {place.coverUrl ? (
                      <img
                        src={place.coverUrl}
                        alt=""
                        loading="lazy"
                        className="h-13 w-[72px] shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex h-13 w-[72px] shrink-0 items-center justify-center rounded-lg bg-[#ECF7F9] text-[#0891B2]">
                        <Icon name="place" className="text-[22px]" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-[#163142]">{place.name}</span>
                      <span className="mt-0.5 line-clamp-1 text-xs text-[#61757A]">
                        {place.address || overview.destination}
                      </span>
                    </span>
                    <Icon
                      name={
                        selectedPlace?.id === place.id ? 'check_circle' : 'radio_button_unchecked'
                      }
                      className="shrink-0 text-[20px] text-[#0891B2]"
                    />
                  </button>
                ))}
              </div>
            )}
            <p className="mt-2.5 text-xs text-[#61757A]">
              Các địa điểm đã có trong lịch trình được ẩn để tránh trùng lặp.
            </p>
          </div>

          <div className="mt-5">
            <h3 className="text-sm font-extrabold text-[#163142]">Khung giờ tham quan</h3>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <label className="min-w-0 rounded-2xl border border-[#E2EAEA] bg-[#F8FBFB] p-3 text-xs font-semibold text-[#61757A]">
                Giờ bắt đầu
                <input
                  type="time"
                  required
                  value={start}
                  disabled={saving}
                  onChange={(e) => setStart(e.target.value)}
                  className="mt-2 block w-full min-w-0 rounded-lg border border-[#DBE7E9] bg-white px-2 py-2.5 text-base font-extrabold tabular-nums text-[#163142] focus:outline-[#0891B2]"
                />
              </label>
              <label className="min-w-0 rounded-2xl border border-[#E2EAEA] bg-[#F8FBFB] p-3 text-xs font-semibold text-[#61757A]">
                Giờ kết thúc
                <input
                  type="time"
                  required
                  value={end}
                  disabled={saving}
                  onChange={(e) => setEnd(e.target.value)}
                  className="mt-2 block w-full min-w-0 rounded-lg border border-[#DBE7E9] bg-white px-2 py-2.5 text-base font-extrabold tabular-nums text-[#163142] focus:outline-[#0891B2]"
                />
              </label>
            </div>
          </div>

          {saveError && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700"
            >
              {saveError}
            </p>
          )}
        </div>

        <footer className="flex items-center justify-end gap-2.5 border-t border-[#E9EFEF] px-6 py-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#DBE7E9] bg-white px-4 py-2.5 text-xs font-bold text-[#506775] hover:bg-[#F5F8F8]"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving || !selectedPlace}
            onClick={() => void save()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E7490] px-5 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#0891B2] active:scale-95 disabled:opacity-50"
          >
            <Icon name="add" className="text-[17px]" />
            {saving ? 'Đang thêm...' : `Thêm vào Ngày ${day.dayNumber}`}
          </button>
        </footer>
      </div>
    </div>
  );
}

// Chỉnh sửa một hoạt động hoặc hoán đổi 2 khung giờ trong cùng lịch trình.
type EditMode = 'time' | 'replace' | 'swap';

function EditActivityModal({
                             overview,
                             activity,
                             day,
                             initialMode,
                             provinceCodes,
                             onClose,
                             onSaved,
                           }: {
  overview: ItineraryOverview;
  activity: ItineraryActivity;
  day: ItineraryOverviewDay;
  initialMode: EditMode;
  provinceCodes: string[] | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [mode, setMode] = useState<EditMode>(initialMode);
  const [start, setStart] = useState(activity.startTime?.slice(0, 5) ?? '');
  const [end, setEnd] = useState(activity.endTime?.slice(0, 5) ?? '');
  const [keyword, setKeyword] = useState('');
  const [province, setProvince] = useState<string | null>(null);
  const [provinceOptions, setProvinceOptions] = useState<{ code: string; name: string }[]>([]);
  const [provinceLoading, setProvinceLoading] = useState(true);
  const [provinceError, setProvinceError] = useState('');
  const [results, setResults] = useState<PlaceSummary[]>([]);
  const [replacement, setReplacement] = useState<PlaceSummary | null>(null);
  const [swapId, setSwapId] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const usedIds = useMemo(
    () => new Set(overview.days.flatMap((d) => d.activities.map((a) => a.placeId))),
    [overview],
  );
  const swapOptions = overview.days.flatMap((d) =>
    d.activities
      .filter((a) => a.itemId !== activity.itemId && a.status === 'PLANNED')
      .map((a) => ({ day: d, activity: a })),
  );
  const swapTarget = swapOptions.find((o) => String(o.activity.itemId) === swapId);

  useEffect(() => {
    let active = true;
    referenceApi
      .provinces()
      .then((list) => {
        if (!active) return;
        if (provinceCodes?.length) {
          const options = list.filter((item) => provinceCodes.includes(item.code));
          setProvinceOptions(options);
          if (options[0]) setProvince(options[0].code);
          else setProvinceError('Không xác định được tỉnh/thành của chuyến đi.');
          return;
        }
        const destination = overview.destination.trim().toLocaleLowerCase('vi');
        const matched = list.find(
          (p) =>
            p.name.trim().toLocaleLowerCase('vi') === destination ||
            p.code.toLowerCase() === destination,
        );
        if (matched) setProvince(matched.code);
        else setProvinceError('Không xác định được mã tỉnh/thành của chuyến đi.');
      })
      .catch((e) => {
        if (active) setProvinceError(errorMessage(e));
      })
      .finally(() => {
        if (active) setProvinceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [overview.destination, provinceCodes]);

  useEffect(() => {
    if (mode !== 'replace' || !province) return;
    let active = true;
    setSearchLoading(true);
    setSearchError('');
    setResults([]);
    const timer = window.setTimeout(() => {
      // Lấy hết mọi địa điểm phù hợp (không giới hạn số lượng), mỗi lần 100 điểm theo giới hạn trang của BE.
      const loadAll = async () => {
        const all: PlaceSummary[] = [];
        for (let page = 0; active; page += 1) {
          const result = await placesApi.list({
            province,
            keyword: keyword.trim(),
            page,
            size: 100,
          });
          all.push(...result.items);
          if (result.items.length === 0 || all.length >= result.total) break;
        }
        return all;
      };
      loadAll()
        .then((items) => {
          if (active) setResults(items.filter((p) => !usedIds.has(p.id)));
        })
        .catch((e) => {
          if (active) setSearchError(errorMessage(e));
        })
        .finally(() => {
          if (active) setSearchLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mode, province, keyword, usedIds]);

  async function save() {
    if (saving) return;
    setSaveError('');
    if (mode === 'swap' && !swapTarget) {
      setSaveError('Hãy chọn hoạt động cần hoán đổi.');
      return;
    }
    if (mode === 'replace' && !replacement) {
      setSaveError('Hãy chọn địa điểm thay thế.');
      return;
    }
    if (mode !== 'swap' && (!start || !end || start >= end)) {
      setSaveError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    setSaving(true);
    try {
      await clientRequest<void>(
        `/travel-plans/${overview.planId}/itineraries/active/edit-activity`,
        {
          method: 'PUT',
          timeoutMs: 60_000,
          body: {
            itineraryId: overview.itineraryId,
            itemId: activity.itemId,
            ...(mode === 'swap'
              ? { swapWithItemId: swapTarget!.activity.itemId }
              : {
                startTime: start + ':00',
                endTime: end + ':00',
                ...(mode === 'replace' ? { placeId: replacement!.id } : {}),
              }),
          },
        },
      );
      onSaved();
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-[#0E2939]/55 backdrop-blur-[3px] sm:items-center sm:p-5"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-activity-title"
        className="flex max-h-[92dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="relative shrink-0 overflow-hidden bg-[#12344A] px-5 py-6 text-white sm:px-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full border-[36px] border-white/5"
          />
          <div className="relative flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#C1E8EC]">
                Ngày {day.dayNumber} · {formatDate(day.visitDate)}
              </p>
              <h2 id="edit-activity-title" className="mt-2 text-2xl font-extrabold tracking-tight">
                Chỉnh sửa hoạt động
              </h2>
              <p className="mt-2 break-words text-sm font-medium text-[#DFF2F4]">
                {activity.placeName}
              </p>
              <p className="mt-1 text-xs text-[#C1E8EC]">
                {formatTime(activity.startTime)} – {formatTime(activity.endTime)}
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 disabled:opacity-50"
            >
              <Icon name="close" className="text-[22px]" />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          <div
            className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F0F5F5] p-1.5"
            role="group"
            aria-label="Cách chỉnh sửa"
          >
            {(
              [
                { id: 'time', label: 'Đổi giờ', icon: 'schedule' },
                { id: 'replace', label: 'Thay địa điểm', icon: 'place' },
                { id: 'swap', label: 'Hoán đổi', icon: 'swap_horiz' },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                disabled={saving}
                aria-pressed={mode === option.id}
                onClick={() => {
                  setMode(option.id);
                  setSaveError('');
                }}
                className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-bold transition-colors sm:flex-row sm:gap-2 ${mode === option.id ? 'bg-white text-[#0891B2] shadow-sm ring-1 ring-[#D7E6E8]' : 'text-[#61757A] hover:bg-white/60'}`}
              >
                <Icon name={option.icon} className="text-[20px]" />
                {option.label}
              </button>
            ))}
          </div>
          {mode === 'replace' && (
            <div className="mt-6">
              <label htmlFor="replacement-search" className="text-sm font-extrabold text-[#163142]">
                Tìm địa điểm trong chuyến đi
              </label>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#DBE7E9] bg-[#F8FBFB] px-3 focus-within:ring-2 focus-within:ring-[#0891B2]/25">
                <Icon name="search" className="text-[22px] text-[#0891B2]" />
                <input
                  id="replacement-search"
                  value={keyword}
                  disabled={saving || !province}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Nhập tên địa điểm..."
                  className="h-12 min-w-0 flex-1 bg-transparent text-sm text-[#163142] outline-none"
                />
              </div>
              {replacement && (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#ECF7F9] p-3 text-sm font-semibold text-[#0E7490]">
                  <Icon name="check_circle" className="text-[20px]" />
                  <span>Đã chọn: {replacement.name}</span>
                </div>
              )}
              {provinceOptions.length > 1 && (
                <select aria-label="Tỉnh/thành thay địa điểm" value={province ?? ''}
                        className="mt-2 w-full rounded-xl border border-[#DBE7E9] bg-white p-2 text-sm"
                        onChange={(event) => { setProvince(event.target.value); setReplacement(null); }}>
                  {provinceOptions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
                </select>
              )}
              {provinceError || searchError ? (
                <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {provinceError || searchError}
                </p>
              ) : provinceLoading || searchLoading ? (
                <p role="status" className="py-5 text-sm text-[#61757A]">
                  Đang tìm địa điểm...
                </p>
              ) : (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
                  {results.length === 0 && (
                    <p className="rounded-xl bg-[#F5F8F8] p-4 text-sm text-[#61757A]">
                      Không tìm thấy địa điểm khác. Thử nhập tên cụ thể.
                    </p>
                  )}
                  {results.map((place) => (
                    <button
                      type="button"
                      key={place.id}
                      disabled={saving}
                      aria-pressed={replacement?.id === place.id}
                      onClick={() => setReplacement(place)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${replacement?.id === place.id ? 'border-[#0891B2] bg-[#ECF7F9]' : 'border-[#E5EDED] hover:bg-[#F5F8F8]'}`}
                    >
                      {place.coverUrl ? (
                        <img
                          src={place.coverUrl}
                          alt=""
                          loading="lazy"
                          className="h-14 w-[76px] shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="flex h-14 w-[76px] shrink-0 items-center justify-center rounded-lg bg-[#ECF7F9] text-[#0891B2]">
                          <Icon name="place" className="text-[24px]" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold text-[#163142]">{place.name}</span>
                        <span className="mt-1 line-clamp-2 text-xs text-[#61757A]">
                          {place.address || overview.destination}
                        </span>
                      </span>
                      <Icon
                        name={
                          replacement?.id === place.id ? 'check_circle' : 'radio_button_unchecked'
                        }
                        className="shrink-0 text-[21px] text-[#0891B2]"
                      />
                    </button>
                  ))}
                </div>
              )}
              <p className="mt-3 text-xs leading-5 text-[#61757A]">
                Các địa điểm đã có trong lịch trình được ẩn khỏi kết quả thay thế.
              </p>
            </div>
          )}
          {mode !== 'swap' ? (
            <div className="mt-6">
              <h3 className="text-sm font-extrabold text-[#163142]">Khung giờ tham quan</h3>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="min-w-0 rounded-2xl border border-[#E2EAEA] bg-[#F8FBFB] p-3 text-xs font-semibold text-[#61757A]">
                  Giờ bắt đầu
                  <input
                    type="time"
                    required
                    value={start}
                    disabled={saving}
                    onChange={(e) => setStart(e.target.value)}
                    className="mt-2 block min-w-0 w-full rounded-lg border border-[#DBE7E9] bg-white px-2 py-3 text-base font-extrabold tabular-nums text-[#163142] focus:outline-[#0891B2]"
                  />
                </label>
                <label className="min-w-0 rounded-2xl border border-[#E2EAEA] bg-[#F8FBFB] p-3 text-xs font-semibold text-[#61757A]">
                  Giờ kết thúc
                  <input
                    type="time"
                    required
                    value={end}
                    disabled={saving}
                    onChange={(e) => setEnd(e.target.value)}
                    className="mt-2 block min-w-0 w-full rounded-lg border border-[#DBE7E9] bg-white px-2 py-3 text-base font-extrabold tabular-nums text-[#163142] focus:outline-[#0891B2]"
                  />
                </label>
              </div>
              {start && end && start < end && (
                <p className="mt-3 flex items-center gap-2 rounded-xl bg-[#ECF7F9] p-3 text-sm font-semibold text-[#0E7490]">
                  <Icon name="schedule" className="text-[18px]" />
                  Khung giờ mới: {start} – {end}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-6">
              <label htmlFor="swap-activity" className="text-sm font-extrabold text-[#163142]">
                Chọn địa điểm muốn đổi vị trí
              </label>
              <select
                id="swap-activity"
                value={swapId}
                disabled={saving}
                onChange={(e) => setSwapId(e.target.value)}
                className="mt-3 h-12 w-full rounded-xl border border-[#DBE7E9] bg-[#F8FBFB] px-3 text-sm text-[#163142] focus:outline-[#0891B2]"
              >
                <option value="">Chọn ngày và địa điểm...</option>
                {swapOptions.map((o) => (
                  <option key={o.activity.itemId} value={o.activity.itemId}>
                    Ngày {o.day.dayNumber} · {formatTime(o.activity.startTime)} ·{' '}
                    {o.activity.placeName}
                  </option>
                ))}
              </select>
              {!swapOptions.length && (
                <p className="mt-3 text-sm text-[#61757A]">Không có hoạt động khác để hoán đổi.</p>
              )}
              {swapTarget && (
                <div className="mt-4 rounded-2xl border border-[#DBE7E9] bg-[#F8FBFB] p-4">
                  <p className="mb-3 text-xs font-bold text-[#61757A]">VỊ TRÍ SAU KHI HOÁN ĐỔI</p>
                  <div className="rounded-xl bg-white p-3">
                    <p className="text-xs font-semibold text-[#0891B2]">
                      Ngày {day.dayNumber} · {formatTime(activity.startTime)} –{' '}
                      {formatTime(activity.endTime)}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[#163142]">
                      {swapTarget.activity.placeName}
                    </p>
                  </div>
                  <div className="flex justify-center py-2 text-[#0891B2]">
                    <Icon name="swap_vert" className="text-[25px]" />
                  </div>
                  <div className="rounded-xl bg-white p-3">
                    <p className="text-xs font-semibold text-[#0891B2]">
                      Ngày {swapTarget.day.dayNumber} · {formatTime(swapTarget.activity.startTime)}{' '}
                      – {formatTime(swapTarget.activity.endTime)}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-[#163142]">
                      {activity.placeName}
                    </p>
                  </div>
                </div>
              )}
              <p className="mt-3 text-xs leading-5 text-[#61757A]">
                Hai địa điểm đổi vị trí nhưng giữ nguyên khung giờ. Hệ thống kiểm tra giờ mở cửa và
                thời gian di chuyển trước khi lưu.
              </p>
            </div>
          )}
          {saveError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-100 bg-red-50 p-3 text-sm leading-5 text-red-700"
            >
              {saveError}
            </p>
          )}
        </div>
        <footer className="shrink-0 border-t border-[#E5EDED] px-5 pb-5 pt-4 sm:px-7">
          <p className="mb-4 flex items-start gap-2 text-xs leading-5 text-[#61757A]">
            <Icon name="info" className="mt-0.5 shrink-0 text-[17px] text-[#0891B2]" />
            Thay đổi được kiểm tra trước khi lưu. Chi phí và thời gian di chuyển sẽ được cập nhật
            theo dữ liệu hiện có.
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-[#DBE7E9] px-5 py-3 text-sm font-bold text-[#506775] hover:bg-[#F5F8F8]"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={
                saving || (mode === 'replace' && !replacement) || (mode === 'swap' && !swapTarget)
              }
              onClick={() => void save()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0E7490] px-4 py-3 text-sm font-bold text-white hover:bg-[#0891B2] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name={saving ? 'hourglass_empty' : 'check'} className="text-[20px]" />
              {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

// =============================================
// TRANG TỔNG QUAN LỊCH TRÌNH
// =============================================

/**
 * BƯỚC 6:
 *
 * Hiển thị lịch trình hoàn chỉnh
 * được Backend tự động sắp xếp.
 *
 * API đọc lịch trình:
 * GET /travel-plans/{planId}/itineraries/active/overview
 *
 * Chỉnh sửa qua PUT /travel-plans/{planId}/itineraries/active/edit-activity.
 * Không sử dụng dữ liệu mẫu.
 * Không dùng AI để xếp lịch.
 */
export default function ItineraryOverviewPage() {
  const { user } = useClientAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Cảnh báo trả về khi vừa tạo lịch trình (truyền từ màn Địa điểm đã chọn qua navigation state).


  const rawPlanId = searchParams.get('planId');

  const planId = rawPlanId === null ? NaN : Number(rawPlanId);

  const validPlanId = Number.isSafeInteger(planId) && planId > 0;
  const gps = useGpsTracker(validPlanId);

  const [overview, setOverview] = useState<ItineraryOverview | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const [notFound, setNotFound] = useState(false);

  const [retryCount, setRetryCount] = useState(0);
  const [planStatus, setPlanStatus] = useState<PlanStatus | null>(null);
  const [provinceCodes, setProvinceCodes] = useState<string[]>();
  const [routeVehicle, setRouteVehicle] =
    useState<GoongVehicle | null | undefined>(
      undefined,
    );
  const [editTarget, setEditTarget] = useState<{
    day: ItineraryOverviewDay;
    activity: ItineraryActivity;
    mode: EditMode;
  } | null>(null);
  const [addDay, setAddDay] = useState<ItineraryOverviewDay | null>(null);
  const [dayStatuses, setDayStatuses] = useState<Record<number, string>>({});
  const [startingDay, setStartingDay] = useState<number | null>(null);
  const [notice, showNotice] = useNotice();
  const [earlyStartConfirm, setEarlyStartConfirm] = useState<ItineraryOverviewDay | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  useEffect(() => {
    setSavedNotice(false);
  }, [planId]);
  // Khóa chỉnh sửa theo từng ngày: chỉ cho thêm/sửa ở các ngày chưa bắt đầu (NOT_STARTED),
  // miễn chuyến đi chưa hoàn thành (COMPLETED) hoặc đã hủy (CANCELLED).
  const planNotFinished = planStatus !== 'COMPLETED' && planStatus !== 'CANCELLED';
  const canEditDay = (dayNumber: number) =>
    planNotFinished && (dayStatuses[dayNumber] ?? 'NOT_STARTED') === 'NOT_STARTED';
  const canEdit = planNotFinished;
  const canStartTrip = planStatus !== 'CANCELLED';

  useEffect(() => {
    if (!validPlanId) return;
    let active = true;
    tripFlowApi
      .tripProgress(planId)
      .then((progress) => {
        if (!active) return;
        const map: Record<number, string> = {};
        for (const d of progress.days) map[d.dayNumber] = d.status;
        setDayStatuses(map);
      })
      .catch(() => {
        if (active) setDayStatuses({});
      });
    return () => {
      active = false;
    };
  }, [planId, validPlanId, retryCount]);

  /** Thực thi gọi BE bắt đầu ngày và mở bản đồ dẫn đường Goong Maps. */
  const executeStartDay = async (dayNumber: number) => {
    if (!validPlanId || startingDay !== null) return;
    const liveUrl = `${liveMapPath(dayNumber)}?planId=${planId}`;
    setStartingDay(dayNumber);
    try {
      await tripFlowApi.startTripDay(planId, dayNumber);
      navigate(liveUrl);
    } catch (caught) {
      showNotice(errorMessage(caught));
    } finally {
      setStartingDay(null);
    }
  };

  /** Kiểm tra điều kiện tuần tự & ngày khởi hành sớm trước khi bắt đầu ngày. */
  const requestStartDay = (day: ItineraryOverviewDay) => {
    if (!validPlanId || startingDay !== null) return;
    const liveUrl = `${liveMapPath(day.dayNumber)}?planId=${planId}`;
    if (dayStatuses[day.dayNumber] === 'IN_PROGRESS') {
      navigate(liveUrl);
      return;
    }
    if (day.dayNumber > 1) {
      const prevNotDone = days.find(
        (d) => d.dayNumber < day.dayNumber && dayStatuses[d.dayNumber] !== 'COMPLETED',
      );
      if (prevNotDone) {
        showNotice(`Bạn cần hoàn thành Ngày ${prevNotDone.dayNumber} trước.`);
        return;
      }
    }
    const today = todayLocalIso();
    if (day.visitDate && today < day.visitDate) {
      setEarlyStartConfirm(day);
      return;
    }
    void executeStartDay(day.dayNumber);
  };

  useEffect(() => {
    setPlanStatus(null);
    setProvinceCodes(undefined);
    setRouteVehicle(undefined);
    setEditTarget(null);
    if (!validPlanId) return;
    let active = true;
    tripFlowApi
      .plan(planId)
      .then((plan) => {
        if (active) {
          setPlanStatus(plan.status);

          setProvinceCodes(
            plan.recommendationOptions?.provinceCodes,
          );

          const options = plan.recommendationOptions;

          const selectedTransports =
            options?.transports ??
            (options?.transport
              ? [options.transport]
              : []);

          const supportedTransport =
            selectedTransports.find(
              (transport) =>
                transport === 'car' ||
                transport === 'motorbike',
            );

          const transport =
            supportedTransport ??
            selectedTransports[0] ??
            'car';

          const vehicle: GoongVehicle | null =
            transport === 'motorbike'
              ? 'bike'
              : transport === 'car'
                ? 'car'
                : null;

          setRouteVehicle(vehicle);
        }
      })
      .catch(() => {
        if (active) setPlanStatus(null);
      });
    return () => {
      active = false;
    };
  }, [validPlanId, planId, retryCount]);

  const [showFeedbackModal, setShowFeedbackModal] = useState(false);

  const [tripFeedback, setTripFeedback] = useState<TripFeedbackResponse | null>(null);

  const selectedUrl = validPlanId
    ? `${CLIENT_ROUTES.TRIP_PLAN_SELECTED}?planId=${planId}`
    : CLIENT_ROUTES.TRIP_PLAN;

  // =============================================
  // LẤY LỊCH TRÌNH THẬT TỪ BACKEND
  // =============================================

  useEffect(() => {
    if (!validPlanId) {
      setOverview(null);
      setLoading(false);
      setNotFound(false);
      setError('Thiếu mã kế hoạch hợp lệ. Hãy mở lịch trình từ chuyến đi của bạn.');
      return;
    }

    let active = true;

    setLoading(true);
    setError(null);
    setNotFound(false);
    setOverview(null);

    tripFlowApi
      .overview(planId)
      .then((data) => {
        if (active) {
          setOverview(data);
        }
      })
      .catch((caught: unknown) => {
        if (!active) return;

        if (caught instanceof ClientApiError && caught.status === 404) {
          setNotFound(true);
        } else {
          setError(errorMessage(caught));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [planId, validPlanId, retryCount]);

  // =============================================
  // DỰ BÁO THỜI TIẾT THEO TỪNG NGÀY
  //
  // Lấy 1 lần cho cả lịch trình, mỗi DayCard tự lọc
  // đúng ngày của mình theo visitDate.
  // =============================================

  const [weatherDaily, setWeatherDaily] = useState<DailyForecast[]>([]);
  const [weatherHourly, setWeatherHourly] = useState<HourlyForecast[]>([]);

  useEffect(() => {
    const itineraryId = overview?.itineraryId;

    if (!itineraryId) {
      setWeatherDaily([]);
      setWeatherHourly([]);
      return;
    }

    let active = true;

    weatherApi
      .forItinerary(itineraryId)
      .then((result) => {
        if (!active) return;
        // Lấy đại diện 1 địa điểm có dữ liệu — lịch trình nhiều điểm nhưng cùng khu vực/khung ngày.
        const place = result.places.find((item) => item.daily.length > 0);
        setWeatherDaily(place?.daily ?? []);
        setWeatherHourly(place?.hourly ?? []);
      })
      .catch(() => {
        if (active) {
          setWeatherDaily([]);
          setWeatherHourly([]);
        }
      });

    return () => {
      active = false;
    };
  }, [overview?.itineraryId]);

  // =============================================
  // TỰ ĐỘNG HIỆN MODAL ĐÁNH GIÁ CHUYẾN ĐI
  //
  // Chỉ khi kế hoạch COMPLETED và khách chưa đánh
  // giá kế hoạch này (mỗi khách 1 lần/kế hoạch).
  // =============================================

  useEffect(() => {
    if (!overview || !validPlanId) return;

    let active = true;
    let timer: number | undefined;

    Promise.all([
      tripFlowApi.plan(planId),
      tripFlowApi.feedback(planId).then(
        (result) => result,
        (caught: unknown) => {
          if (caught instanceof ClientApiError && caught.status === 404) {
            return null;
          }
          throw caught;
        },
      ),
    ])
      .then(([plan, feedback]) => {
        if (!active) return;

        setTripFeedback(feedback);

        if (feedback || plan.status !== 'COMPLETED') {
          return;
        }

        timer = window.setTimeout(() => {
          if (active) setShowFeedbackModal(true);
        }, FEEDBACK_PROMPT_DELAY_MS);
      })
      .catch(() => {
        // Không chặn trang nếu kiểm tra đánh giá lỗi
      });

    return () => {
      active = false;
      if (timer) window.clearTimeout(timer);
    };
  }, [overview, planId, validPlanId]);

  // =============================================
  // TỔNG HỢP THÔNG TIN HIỂN THỊ
  // =============================================

  const days = useMemo(
    () => [...(overview?.days ?? [])].sort((a, b) => a.dayNumber - b.dayNumber),
    [overview],
  );

  // Tối đa 5 địa điểm đã chọn (bỏ trùng theo placeId, giữ thứ tự xuất hiện đầu tiên) — cho danh
  // sách ảnh tự nổi bật cạnh tên chuyến đi.
  const placeHighlights: PlaceHighlight[] = useMemo(() => {
    const seen = new Set<number>();
    const result: PlaceHighlight[] = [];
    for (const day of days) {
      for (const activity of day.activities) {
        if (seen.has(activity.placeId)) continue;
        seen.add(activity.placeId);
        result.push({
          id: activity.placeId,
          name: activity.placeName,
          imageUrl: activity.imageUrl ?? '',
        });
        if (result.length >= MAX_PLACE_HIGHLIGHTS) return result;
      }
    }
    return result;
  }, [days]);

  const totalActivities = useMemo(
    () => days.reduce((sum, day) => sum + day.activities.length, 0),
    [days],
  );
  const itineraryIssues = useMemo(() => {
    const summaries = days.map((day) => summarizeDayTravel(day.activities));

    return {
      longLegs: summaries.reduce((sum, day) => sum + day.longTravelCount, 0),
      unscheduled: summaries.reduce((sum, day) => sum + day.unscheduledCount, 0),
      heavyTravelDays: summaries.filter((day) => day.totalTravelMinutes > DAILY_TRAVEL_WARNING).length,
      warningDays: days.filter(
        (day) =>
          Boolean(day.notes) ||
          day.activities.some(
            (activity) =>
              activity.notes?.includes(
                '[Cảnh báo lịch trình]',
              ),
          ),
      ).length,
    };
  }, [days]);

  const hasItineraryIssues =
    itineraryIssues.longLegs > 0 ||
    itineraryIssues.unscheduled > 0 ||
    itineraryIssues.heavyTravelDays > 0 ||
    itineraryIssues.warningDays > 0;
  const totalCost = overview?.totalEstimatedCost ?? 0;

  const budget = overview?.budget;

  const currency = overview?.currency ?? 'VND';

  return (
    <div className="pb-28 md:pb-8">
      {/* HEADER */}
      <PageBar
        title="Lịch trình của bạn"
        subtitle={overview?.destination}
        backTo={selectedUrl}
        actions={
          overview ? (
            <Link
              to={CLIENT_ROUTES.TRIPS}
              className="rounded-full bg-white px-3 py-2 text-[11px] font-bold text-[#0E7490]"
            >
              Chuyến đi của tôi
            </Link>
          ) : undefined
        }
      />

      {/* CẢNH BÁO KHI TẠO LỊCH TRÌNH: không chặn, chỉ nhắc người dùng kiểm tra lại */}
      {overview && hasItineraryIssues && (
        <section
          role="status"
          className="mb-4 rounded-[20px] border border-amber-200 bg-amber-50 p-4 sm:p-5"
        >
          <div className="flex items-start gap-3">
            <Icon
              name="warning"
              className="mt-0.5 shrink-0 text-[25px] text-amber-600"
            />

            <div className="min-w-0 flex-1">
              <h3 className="text-base font-extrabold text-amber-900">
                Lịch trình có một số điểm cần lưu ý
              </h3>

              <div className="mt-3 space-y-2 text-sm text-amber-800">

                {itineraryIssues.longLegs > 0 && (
                  <p>
                    • {itineraryIssues.longLegs} chặng di chuyển
                    dài hơn 60 phút.
                  </p>
                )}

                {itineraryIssues.heavyTravelDays > 0 && (
                  <p>
                    • {itineraryIssues.heavyTravelDays} ngày có
                    tổng thời gian di chuyển trên 2 giờ.
                  </p>
                )}

                {itineraryIssues.unscheduled > 0 && (
                  <p>
                    • {itineraryIssues.unscheduled} địa điểm chưa
                    có khung giờ phù hợp.
                  </p>
                )}

                {itineraryIssues.warningDays > 0 && (
                  <p>
                    • Có lưu ý về lịch trình tại{' '}
                    {itineraryIssues.warningDays} ngày.
                    Vui lòng xem chi tiết bên dưới.
                  </p>
                )}

              </div>

              <p className="mt-3 text-xs leading-5 text-amber-700">
                Hệ thống vẫn giữ toàn bộ địa điểm đã chọn.
                Bạn có thể điều chỉnh lịch trình để chuyến đi
                thuận tiện hơn.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ĐANG TẢI */}
      {loading && (
        <div role="status" className="rounded-[20px] bg-white p-9 text-center">
          <span className="mx-auto block h-8 w-8 animate-spin rounded-full border-2 border-[#C0F5FB] border-t-[#0891B2]" />

          <p className="mt-3 text-[13px] font-semibold text-[#0891B2]">Đang tải lịch trình ...</p>
        </div>
      )}

      {/* LỖI HOẶC CHƯA CÓ LỊCH TRÌNH */}
      {!loading && (error || notFound) && (
        <div className="flex flex-col items-center rounded-[20px] bg-white px-5 py-10 text-center">
          <Icon name="event_note" className="text-[42px] text-[#92B4B8]" />

          <h2 className="mt-3 text-[16px] font-extrabold text-[#13364A]">
            {notFound ? 'Chưa tìm thấy lịch trình đã tạo' : 'Không thể tải lịch trình'}
          </h2>

          <p role="alert" className="mt-2 max-w-md text-[12px] leading-5 text-[#72818C]">
            {notFound
              ? 'Kế hoạch này chưa có lịch trình ACTIVE, hoặc lịch trình không thể truy cập. Hãy kiểm tra địa điểm đã chọn và tạo lịch trình.'
              : error}
          </p>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {validPlanId && (
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                className="rounded-full bg-[#E1F9FB] px-5 py-2.5 text-[12px] font-bold text-[#0E7490]"
              >
                Thử tải lại
              </button>
            )}

            <Link
              to={selectedUrl}
              className="rounded-full bg-[#0E7490] px-5 py-2.5 text-[12px] font-bold text-white"
            >
              {validPlanId ? 'Xem địa điểm đã chọn' : 'Tạo kế hoạch'}
            </Link>
          </div>
        </div>
      )}

      {/* LỊCH TRÌNH BACKEND TRẢ VỀ */}
      {!loading && !error && !notFound && overview && (
        <>
          <section className="relative overflow-hidden rounded-[28px] bg-[#12344A] px-6 py-5 text-white shadow-[0_12px_30px_rgba(8,47,73,0.12)] sm:px-9 sm:py-6">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[#0891B2]" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-32 -top-40 h-[420px] w-[420px] rounded-full border-[60px] border-white/[0.06]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-40 right-24 h-[330px] w-[330px] rounded-full border-[46px] border-white/[0.06]"
            />
            <div className="relative flex flex-wrap items-start justify-between gap-6">
              <div className="min-w-0 max-w-2xl">
                <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#BCE6EB]">
                  <Icon name="route" className="text-[20px]" />
                  HÀNH TRÌNH CỦA BẠN
                </p>
                <h2 className="mt-3 break-words text-3xl font-extrabold leading-tight tracking-tight sm:text-[38px]">
                  {overview.itineraryTitle}
                </h2>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#DFF2F4]">
                  <span className="flex items-center gap-1.5">
                    <Icon name="location_on" className="text-[18px]" />
                    {overview.destination}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Icon name="calendar_month" className="text-[18px]" />
                    {formatDate(overview.startDate)} – {formatDate(overview.endDate)}
                  </span>
                </div>
                {overview.itineraryNotes && (
                  <p className="mt-4 text-sm leading-6 text-[#D4EDEF]">{overview.itineraryNotes}</p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-3">
                <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#D3EDF0]">
                    <Icon name="event_available" className="text-[18px]" />
                    {planStatus ? STATUS_LABELS[planStatus] : 'Lịch trình của bạn'}
                  </p>
                  <p className="mt-1 text-xs text-[#C1E6EA]">Phiên bản {overview.versionNumber}</p>
                </div>
              </div>
            </div>
            <PlaceHighlightList items={placeHighlights} className="relative -mt-40 w-full" />
          </section>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:gap-4 lg:grid-cols-4">
            <SummaryCard icon="calendar_month" label="Thời lượng" value={`${days.length} ngày`} />
            <SummaryCard icon="place" label="Hoạt động" value={`${totalActivities} địa điểm`} />
            <SummaryCard
              icon="account_balance_wallet"
              label="Chi phí dự kiến"
              value={formatMoney(totalCost, currency)}
            />
            <SummaryCard icon="savings" label="Ngân sách" value={formatMoney(budget, currency)} />
          </div>

          <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px] xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="order-2 min-w-0 lg:order-1">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#163142]">
                    Lịch trình từng ngày
                  </h2>
                  <p className="mt-1 text-sm text-[#61757A]">
                    {canEdit && overview.status === 'ACTIVE'
                      ? 'Tùy chỉnh từng điểm dừng theo cách của bạn.'
                      : 'Theo dõi các điểm dừng trong hành trình.'}
                  </p>
                </div>
                <Link
                  to={selectedUrl}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#DBE7E9] bg-white px-3 py-2 text-xs font-bold text-[#0E7490] hover:bg-[#ECF7F9]"
                >
                  <Icon name="format_list_bulleted" className="text-[18px]" />
                  Địa điểm đã chọn
                </Link>
              </div>
              {days.length > 0 && (
                <nav
                  aria-label="Đi nhanh tới ngày"
                  className="mb-4 flex gap-2 overflow-x-auto pb-2 lg:hidden"
                >
                  {days.map((day) => (
                    <button
                      key={day.dayId}
                      type="button"
                      onClick={() =>
                        document
                          .getElementById(`itinerary-day-${day.dayId}`)
                          ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                      }
                      className="shrink-0 rounded-xl border border-[#DBE7E9] bg-white px-4 py-2 text-xs font-bold text-[#0E7490] hover:bg-[#ECF7F9]"
                    >
                      Ngày {day.dayNumber}
                    </button>
                  ))}
                </nav>
              )}
              {savedNotice && (
                <p
                  role="status"
                  className="mb-4 flex items-center gap-2 rounded-xl border border-[#C7E3E6] bg-[#ECF7F9] p-4 text-sm font-semibold text-[#0E7490]"
                >
                  <Icon name="check_circle" className="text-[20px]" />
                  Đã lưu thay đổi lịch trình.
                </p>
              )}
              {days.length === 0 ? (
                <div className="rounded-[24px] border border-[#E2EAEA] bg-white p-8 text-center text-sm text-[#61757A]">
                  Lịch trình chưa có ngày hoặc hoạt động nào.
                </div>
              ) : (
                <div className="grid min-w-0 gap-5">
                  {days.map((day) => (
                    <DayCard
                      key={day.dayId}
                      day={day}
                      planId={overview.planId}
                      currency={currency}
                      vehicle={routeVehicle}
                      gps={gps}
                      dailyForecast={weatherDaily}
                      hourlyForecast={weatherHourly}
                      dayExecutionStatus={dayStatuses[day.dayNumber]}
                      starting={startingDay === day.dayNumber}
                      canStart={canStartTrip && overview.status === 'ACTIVE'}
                      startLocked={
                        day.dayNumber > 1 &&
                        days.some(
                          (d) =>
                            d.dayNumber < day.dayNumber && dayStatuses[d.dayNumber] !== 'COMPLETED',
                        )
                      }
                      onStart={() => requestStartDay(day)}
                      onEdit={
                        canEditDay(day.dayNumber) && overview.status === 'ACTIVE'
                          ? (activity, mode) => setEditTarget({ day, activity, mode })
                          : undefined
                      }
                      onAdd={
                        canEditDay(day.dayNumber) && overview.status === 'ACTIVE'
                          ? () => setAddDay(day)
                          : undefined
                      }
                    />
                  ))}
                </div>
              )}
            </div>
            <aside className="order-1 grid min-w-0 gap-4 lg:sticky lg:top-20 lg:order-2">
              <BudgetCard total={totalCost} budget={budget} currency={currency} />
              {days.length > 0 && (
                <section className="hidden rounded-[24px] border border-[#E2EAEA] bg-white p-5 lg:block">
                  <h3 className="text-sm font-extrabold text-[#163142]">
                    Các ngày trong chuyến đi
                  </h3>
                  <nav
                    aria-label="Danh sách ngày"
                    className="mt-3 max-h-52 space-y-1 overflow-y-auto"
                  >
                    {days.map((day) => (
                      <button
                        key={day.dayId}
                        type="button"
                        onClick={() =>
                          document
                            .getElementById(`itinerary-day-${day.dayId}`)
                            ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
                        }
                        /* Hiệu ứng nhấn nhún + trượt mũi tên sang phải khi di chuột ở mục chọn nhanh ngày */
                        className="group flex w-full cursor-pointer items-center gap-3 rounded-xl p-2.5 text-left transition-all duration-150 hover:bg-[#ECF7F9] active:scale-[0.98] focus-visible:outline-[#0891B2]"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ECF7F9] text-sm font-extrabold text-[#0891B2] transition-colors group-hover:bg-[#0E7490] group-hover:text-white">
                          {day.dayNumber}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-[#163142]">
                            {day.title || `Ngày ${day.dayNumber}`}
                          </span>
                          <span className="mt-1 block text-xs text-[#61757A]">
                            {day.activities.length} hoạt động · {formatDate(day.visitDate)}
                          </span>
                        </span>
                        <Icon
                          name="chevron_right"
                          className="shrink-0 text-[19px] text-[#0891B2] transition-transform duration-200 group-hover:translate-x-1"
                        />
                      </button>
                    ))}
                  </nav>
                </section>
              )}
              <div className="flex items-start gap-3 rounded-2xl border border-[#E2EAEA] bg-[#F5F9F9] p-4 text-xs leading-5 text-[#61757A]">
                <Icon name="info" className="mt-0.5 shrink-0 text-[20px] text-[#0891B2]" />
                <p>
                  Lịch trình được sắp xếp bằng thuật toán. Thời gian di chuyển là ước
                  lượng.{' '}
                  {canEdit && overview.status === 'ACTIVE'
                    ? 'Bạn có thể đổi giờ, thay địa điểm hoặc hoán đổi các hoạt động trước khi khởi hành.'
                    : 'Chỉnh sửa chỉ khả dụng trước khi chuyến đi bắt đầu.'}
                </p>
              </div>
            </aside>
          </div>

          {/* ĐÁNH GIÁ CỦA BẠN */}
          {tripFeedback && (
            <div className="mt-6 rounded-[24px] border border-[#E2EAEA] bg-white p-5 shadow-[0_6px_24px_rgba(8,47,73,0.04)]">
              <div className="flex items-center gap-2.5">
                <Avatar url={user?.avatarUrl} size={36} iconSize={21} />

                <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-[#13364A]">
                  {user?.name ?? 'Bạn'}
                </span>

                <span className="flex shrink-0" aria-label={`${tripFeedback.rating} sao`}>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <Icon
                      key={value}
                      name="star"
                      filled={value <= tripFeedback.rating}
                      className="text-[16px] text-[#F2B01E]"
                    />
                  ))}
                </span>
              </div>

              <p className="mt-2.5 flex items-center gap-1.5 text-[12px] font-bold text-[#0891B2]">
                <Icon name="verified" filled className="text-[15px]" />
                Đánh giá của bạn
              </p>

              {tripFeedback.comment && (
                <p className="mt-2 text-[12px] leading-5 text-[#506775]">
                  “{tripFeedback.comment}”
                </p>
              )}
            </div>
          )}
        </>
      )}

      {editTarget && overview && canEdit && (
        <EditActivityModal
          overview={overview}
          day={editTarget.day}
          activity={editTarget.activity}
          initialMode={editTarget.mode}
          provinceCodes={provinceCodes}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            setSavedNotice(true);
            setRetryCount((count) => count + 1);
          }}
        />
      )}

      {addDay && overview && canEdit && (
        <AddActivityModal
          overview={overview}
          day={addDay}
          provinceCodes={provinceCodes}
          onClose={() => setAddDay(null)}
          onSaved={() => {
            setAddDay(null);
            setSavedNotice(true);
            setRetryCount((count) => count + 1);
          }}
        />
      )}

      {/* HỘP THOẠI XÁC NHẬN KHI BẮT ĐẦU SỚM HƠN NGÀY DỰ KIẾN */}
      {earlyStartConfirm &&
        overview &&
        (() => {
          const today = todayLocalIso();
          const isFirstDay = earlyStartConfirm.dayNumber === 1;
          const shiftedEnd = addDaysIso(today, Math.max(0, days.length - 1));
          return (
            <ConfirmDialog
              title={
                isFirstDay
                  ? 'Bắt đầu chuyến đi sớm?'
                  : `Bắt đầu Ngày ${earlyStartConfirm.dayNumber} sớm?`
              }
              message={
                isFirstDay
                  ? `Chuyến đi dự kiến khởi hành vào ${formatDate(earlyStartConfirm.visitDate)}. Nếu bắt đầu ngay hôm nay (${formatDate(today)}), toàn bộ lịch trình sẽ tự cập nhật sang ${formatDate(today)} – ${formatDate(shiftedEnd)} để đồng bộ dự báo thời tiết.`
                  : `Ngày ${earlyStartConfirm.dayNumber} dự kiến vào ${formatDate(earlyStartConfirm.visitDate)}. Bạn có chắc muốn bắt đầu sớm ngay hôm nay không?`
              }
              confirmLabel={isFirstDay ? 'Bắt đầu ngay hôm nay' : 'Bắt đầu ngay'}
              cancelLabel="Hủy"
              onConfirm={() => {
                const targetDay = earlyStartConfirm.dayNumber;
                setEarlyStartConfirm(null);
                void executeStartDay(targetDay);
              }}
              onClose={() => setEarlyStartConfirm(null)}
            />
          );
        })()}

      {/* MODAL ĐÁNH GIÁ CHUYẾN ĐI */}
      {showFeedbackModal && validPlanId && (
        <TripFeedbackModal
          planId={planId}
          onClose={() => setShowFeedbackModal(false)}
          onSubmitted={(feedback: TripFeedbackResponse) => setTripFeedback(feedback)}
        />
      )}
      {/* Toast nổi tự biến mất ở cạnh dưới màn hình — luôn thấy dù đang cuộn ở bất kỳ ngày nào */}
      <NoticeToast message={notice} />
    </div>
  );
}
