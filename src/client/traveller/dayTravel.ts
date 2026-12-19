import type {
  ItineraryActivity,
  ItineraryTravelSummary,
} from '@/client/api/tripFlowApi';

// ==========================================================
// 1. CẤU HÌNH NGƯỠNG CẢNH BÁO
// ==========================================================

// Một chặng di chuyển trên 60 phút
export const FAR_TRAVEL_MINUTES = 60;

// Tổng thời gian di chuyển trong ngày trên 120 phút
export const DAILY_TRAVEL_WARNING = 120;

// ==========================================================
// 2. DỮ LIỆU ĐẦU VÀO CỦA MỘT NGÀY
// ==========================================================

type DayInput = {
  activities: readonly ItineraryActivity[];

  travelSummary?: ItineraryTravelSummary | null;
};

// ==========================================================
// 3. KIỂM TRA HOẠT ĐỘNG ĐÃ CÓ KHUNG GIỜ
// ==========================================================

export function hasTimeSlot(
  activity: ItineraryActivity,
): boolean {
  return (
    activity.hasTimeSlot !== false &&
    Boolean(activity.startTime?.trim()) &&
    Boolean(activity.endTime?.trim())
  );
}

// ==========================================================
// 4. KIỂM TRA DỮ LIỆU THỜI GIAN VÀ KHOẢNG CÁCH
// ==========================================================

function isKnown(
  value: number | null | undefined,
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0
  );
}

// ==========================================================
// 5. TÍNH THỐNG KÊ DI CHUYỂN
// ==========================================================

// Sử dụng khi Backend chưa trả thống kê
// hoặc số lượng địa điểm trong ngày đã thay đổi.

function calculateSummary(
  scheduled: readonly ItineraryActivity[],
  unscheduledCount: number,
): ItineraryTravelSummary {

  // N địa điểm đã xếp giờ sẽ có N - 1 chặng
  const legCount = Math.max(
    0,
    scheduled.length - 1,
  );

  // Số chặng đã biết thời gian
  let knownLegCount = 0;

  // Số chặng di chuyển quá xa
  let longTravelCount = 0;

  // Tổng thời gian di chuyển đã biết
  let knownTravelMinutes = 0;

  // Tổng khoảng cách di chuyển
  let meters = 0;

  // Kiểm tra dữ liệu khoảng cách có đầy đủ hay không
  let distanceComplete = legCount > 0;

  // Bỏ qua điểm đầu tiên trong ngày.
  // Thông tin chặng di chuyển được lưu trên điểm đến.
  for (const stop of scheduled.slice(1)) {

    const minutes = stop.travelTimeMinutes;

    const distance = stop.travelDistanceMeters;

    // ======================================================
    // TÍNH THỜI GIAN DI CHUYỂN
    // ======================================================

    if (isKnown(minutes)) {

      knownLegCount++;

      knownTravelMinutes += minutes;

      // Kiểm tra chặng di chuyển quá 60 phút
      if (minutes > FAR_TRAVEL_MINUTES) {

        longTravelCount++;
      }
    }

    // ======================================================
    // TÍNH KHOẢNG CÁCH DI CHUYỂN
    // ======================================================

    if (isKnown(distance)) {

      meters += distance;

    } else {

      distanceComplete = false;
    }
  }

  // Số chặng chưa xác định được thời gian
  const unknownLegCount =
    legCount - knownLegCount;

  return {

    // Số hoạt động đã xếp giờ
    scheduledCount: scheduled.length,

    // Số hoạt động đang chờ xếp giờ
    unscheduledCount,

    // Tổng số chặng
    legCount,

    // Số chặng đã biết thời gian
    knownLegCount,

    // Số chặng chưa biết thời gian
    unknownLegCount,

    // Số chặng quá 60 phút
    longTravelCount,

    // Thời gian của các chặng đã biết
    knownTravelMinutes,

    // Chỉ trả tổng thời gian khi đủ dữ liệu
    totalTravelMinutes:
      unknownLegCount === 0
        ? knownTravelMinutes
        : null,

    // Chỉ trả tổng khoảng cách khi đủ dữ liệu
    totalTravelDistanceMeters:
      distanceComplete
        ? meters
        : null,
  };
}

// ==========================================================
// 6. LẤY THỐNG KÊ DI CHUYỂN CỦA TỪNG NGÀY
// ==========================================================

export function getDayTravel({
                               activities,
                               travelSummary,
                             }: DayInput) {

  // Chỉ lấy hoạt động còn trong kế hoạch.
  // Hỗ trợ dữ liệu cũ chưa có trường status.
  const planned = activities

    .filter(
      (item) =>
        item.status === 'PLANNED' ||
        item.status === undefined,
    )

    // Giữ đúng thứ tự hoạt động được Backend trả về
    .sort(
      (a, b) => a.itemOrder - b.itemOrder,
    );

  // Danh sách hoạt động đã có khung giờ
  const scheduled: ItineraryActivity[] = [];

  // Danh sách hoạt động chưa có khung giờ
  const unscheduled: ItineraryActivity[] = [];

  for (const item of planned) {

    if (hasTimeSlot(item)) {

      scheduled.push(item);

    } else {

      unscheduled.push(item);
    }
  }

  // ========================================================
  // 7. ƯU TIÊN THỐNG KÊ TỪ BACKEND
  // ========================================================

  // Kiểm tra thống kê có khớp với danh sách hiện tại
  const summary =
    travelSummary &&

    travelSummary.scheduledCount ===
    scheduled.length &&

    travelSummary.unscheduledCount ===
    unscheduled.length &&

    travelSummary.legCount ===
    Math.max(0, scheduled.length - 1)

      // Dùng thống kê Backend khi số lượng khớp
      ? travelSummary

      // Tính lại nếu thiếu thống kê hoặc số lượng đã thay đổi
      : calculateSummary(
        scheduled,
        unscheduled.length,
      );

  return {

    // Toàn bộ thông tin thống kê
    ...summary,

    // Danh sách dùng để hiển thị tuyến đường trên bản đồ
    scheduled,

    // Danh sách các hoạt động đang chờ xếp giờ
    unscheduled,

    // Tổng thời gian đã biết vượt quá 120 phút
    exceedsDailyTravelLimit:
      summary.knownTravelMinutes >
      DAILY_TRAVEL_WARNING,
  };
}

// ==========================================================
// 8. GIỮ TƯƠNG THÍCH VỚI GIAO DIỆN HIỆN TẠI
// ==========================================================

// ItineraryOverviewPage hiện tại vẫn sử dụng hàm này.
// Giữ lại để tránh lỗi TypeScript trước khi sửa bước 9.

export function summarizeDayTravel(
  activities: readonly ItineraryActivity[],
) {

  const result = getDayTravel({
    activities,
  });

  return {

    ...result,

    // Giao diện cũ sử dụng số phút đã biết
    // và hiển thị kèm số chặng đã tính được.
    totalTravelMinutes:
    result.knownTravelMinutes,
  };
}