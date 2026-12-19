import { useEffect, useRef, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';

import { Icon } from '@/shared/components';
import { errorMessage } from '@/client/api/http';

import {
  tripFlowApi,
  type TravelPlanResponse,
  type TripPlace,
} from '@/client/api/tripFlowApi';

import {
  CLIENT_ROUTES,
  suggestionPath,
} from '@/client/routePaths';

import {
  ConfirmDialog,
  NoticeToast,
} from '@/client/ui/Overlay';

import { routeNotice } from '@/client/ui/useNotice';
import PageBar from '@/client/ui/PageBar';

// ==========================================================
// 1. CẤU HÌNH CHUNG
// ==========================================================

const money = new Intl.NumberFormat('vi-VN');

const transportLabels = {
  CAR: 'Ô tô',
  MOTORBIKE: 'Xe máy',
  BOTH: 'Ô tô / Xe máy',
};

// Đồng bộ với nhịp độ của bộ xếp lịch Backend
const paceOptions = {
  RELAXED: {
    name: 'Thư thả',
    perDay: 3,
  },

  BALANCED: {
    name: 'Cân bằng',
    perDay: 4,
  },

  PACKED: {
    name: 'Dày đặc',
    perDay: 6,
  },
};

// ==========================================================
// 2. TÍNH SỐ NGÀY CỦA CHUYẾN ĐI
// ==========================================================

function countDays(plan: TravelPlanResponse) {
  const start = Date.parse(
    `${plan.startDate}T00:00:00Z`,
  );

  const end = Date.parse(
    `${plan.endDate}T00:00:00Z`,
  );

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end < start
  ) {
    return 0;
  }

  return Math.round((end - start) / 86_400_000) + 1;
}

// ==========================================================
// 3. KIỂM TRA TỌA ĐỘ ĐỊA ĐIỂM
// ==========================================================

function hasCoordinates(place: TripPlace) {
  const { latitude, longitude } = place;

  return (
    latitude != null &&
    longitude != null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

// ==========================================================
// 4. HIỂN THỊ GIÁ THAM KHẢO
// ==========================================================

function placeCost(
  place: TripPlace,
  currency: string,
) {
  if (place.estimatedCost == null) {
    return 'Chưa có giá tham khảo';
  }

  if (place.estimatedCost === 0) {
    return 'Miễn phí';
  }

  return `${money.format(place.estimatedCost)} ${
    place.currency || currency
  }`;
}

// ==========================================================
// 5. TỔNG HỢP CHI PHÍ CÁC ĐỊA ĐIỂM
// ==========================================================

function CostSummary({
                       places,
                       currency,
                     }: {
  places: TripPlace[];
  currency: string;
}) {
  const totals = new Map<string, number>();

  let missing = 0;

  for (const place of places) {
    if (place.estimatedCost == null) {
      missing++;
      continue;
    }

    const unit = place.currency || currency;

    totals.set(
      unit,
      (totals.get(unit) ?? 0) + place.estimatedCost,
    );
  }

  return (
    <section className="mt-4 rounded-2xl border border-[#DCECEE] bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">

        <h2 className="text-sm font-bold text-[#13364A]">
          Tổng giá tham khảo
        </h2>

        <p className="text-sm font-extrabold text-[#0E7490]">
          {totals.size
            ? Array.from(
              totals,
              ([unit, total]) =>
                `${money.format(total)} ${unit}`,
            ).join(' + ')
            : 'Chưa có dữ liệu'}
        </p>
      </div>

      <p className="mt-2 text-xs leading-5 text-[#506581]">
        Giá chưa nhân theo số người và chưa bao gồm
        chi phí di chuyển.

        {missing > 0 &&
          ` Có ${missing} địa điểm chưa có giá.`}
      </p>
    </section>
  );
}

// ==========================================================
// 6. THÔNG TIN KẾ HOẠCH VÀ CẢNH BÁO TRƯỚC KHI XẾP LỊCH
// ==========================================================

function PlanSummary({
                       plan,
                       places,
                     }: {
  plan: TravelPlanResponse;
  places: TripPlace[];
}) {
  const days = countDays(plan);

  const pace =
    paceOptions[plan.travelPace] ??
    paceOptions.BALANCED;

  // Số địa điểm phù hợp với nhịp độ đã chọn
  const suggested = days * pace.perDay;

  // Số địa điểm thiếu tọa độ hợp lệ
  const missing = places.filter(
    (place) => !hasCoordinates(place),
  ).length;

  // Kiểm tra số lượng địa điểm vượt mức gợi ý
  const crowded =
    days > 0 && places.length > suggested;

  return (
    <section className="rounded-[22px] bg-[#E3F9FB] p-4 text-[#13364A]">

      {/* TÊN KẾ HOẠCH */}
      <h2 className="break-words text-lg font-extrabold text-[#0E7490]">
        {plan.title}
      </h2>

      <p className="mt-1 text-sm">
        {plan.destination}
      </p>

      {/* THÔNG TIN CHUYẾN ĐI */}
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-[#0E7490]">

        <span className="rounded-full bg-white px-3 py-2">
          {days
            ? `${days} ngày`
            : 'Chưa rõ ngày đi'}
        </span>

        <span className="rounded-full bg-white px-3 py-2">
          {plan.groupSize} người
        </span>

        <span className="rounded-full bg-white px-3 py-2">
          {pace.name}
        </span>
      </div>

      {/* GIẢI THÍCH CƠ CHẾ XẾP LỊCH */}
      {places.length > 0 && (
        <p className="mt-3 text-[13px] leading-5">
          Smart Travel ưu tiên xếp các điểm gần nhau
          vào cùng ngày, tùy giờ mở cửa.
          Lịch sẽ có cảnh báo nếu phát hiện chặng đường
          dài lặp lại giữa hai khu vực.
        </p>
      )}

      {/* CẢNH BÁO TRƯỚC KHI TẠO LỊCH */}
      {(crowded || missing > 0) && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] leading-5 text-amber-900">

          <h3 className="flex items-center gap-2 font-bold">
            <Icon
              name="warning"
              className="text-lg"
            />

            Lưu ý về lịch trình
          </h3>

          {/* CẢNH BÁO QUÁ NHIỀU ĐỊA ĐIỂM */}
          {crowded && (
            <p className="mt-1">
              Bạn đã chọn {places.length} điểm cho
              {' '}{days} ngày. Với nhịp độ này, gợi ý là
              khoảng {pace.perDay} điểm/ngày.
              Một số điểm có thể chưa xếp được giờ.
            </p>
          )}

          {/* CẢNH BÁO THIẾU TỌA ĐỘ */}
          {missing > 0 && (
            <p className="mt-1">
              Có {missing} địa điểm thiếu tọa độ hợp lệ.
              Thời gian di chuyển đến hoặc đi từ các
              điểm này có thể chưa xác định.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// ==========================================================
// 7. LẤY PLAN ID TỪ URL
// ==========================================================

export default function SelectedPlacesPage() {
  const [params] = useSearchParams();

  const raw = params.get('planId') ?? '';

  const planId = /^\d+$/.test(raw)
    ? Number(raw)
    : 0;

  // Đổi kế hoạch thì xóa trạng thái của trang cũ
  return (
    <Selection
      key={planId}
      planId={planId}
    />
  );
}

// ==========================================================
// 8. TRANG QUẢN LÝ ĐỊA ĐIỂM ĐÃ CHỌN
// ==========================================================

function Selection({
                     planId,
                   }: {
  planId: number;
}) {
  const navigate = useNavigate();

  const location = useLocation();

  const valid =
    Number.isSafeInteger(planId) && planId > 0;

  const [notice, setNotice] = useState(
    () => routeNotice(location.state),
  );

  const [plan, setPlan] =
    useState<TravelPlanResponse | null>(null);

  const [places, setPlaces] =
    useState<TripPlace[]>([]);

  const [error, setError] = useState<string | null>(
    valid
      ? null
      : 'Thiếu mã kế hoạch hợp lệ. Hãy tạo kế hoạch trước.',
  );

  const [retry, setRetry] = useState(0);

  const [showTop, setShowTop] = useState(false);

  const [actionError, setActionError] =
    useState<string | null>(null);

  const [removing, setRemoving] =
    useState<TripPlace | null>(null);

  const [pending, setPending] =
    useState<number | 'generate' | null>(null);

  const mounted = useRef(false);

  // Ngăn gửi nhiều yêu cầu cùng lúc
  const submitting = useRef(false);

  const busy = pending !== null;

  const generating = pending === 'generate';

  // Đồng bộ điều kiện chỉnh sửa với Backend
  const editable =
    plan?.status === 'DRAFT' ||
    plan?.status === 'PLANNED';

  const suggestions =
    `${CLIENT_ROUTES.TRIP_SUGGESTIONS}?planId=${planId}`;

  // ========================================================
  // 9. XỬ LÝ NÚT CUỘN LÊN ĐẦU TRANG
  // ========================================================

  useEffect(() => {
    const update = () =>
      setShowTop(window.scrollY > 360);

    update();

    window.addEventListener(
      'scroll',
      update,
      { passive: true },
    );

    return () =>
      window.removeEventListener('scroll', update);
  }, []);

  // ========================================================
  // 10. THÔNG BÁO TỰ ĐỘNG ẨN
  // ========================================================

  useEffect(() => {
    if (!notice) return;

    const timer = window.setTimeout(
      () => setNotice(null),
      4000,
    );

    return () => window.clearTimeout(timer);
  }, [notice]);

  // ========================================================
  // 11. LẤY KẾ HOẠCH VÀ ĐỊA ĐIỂM TỪ BACKEND
  // ========================================================

  useEffect(() => {
    if (!valid) return;

    let active = true;

    mounted.current = true;

    Promise.all([
      tripFlowApi.plan(planId),
      tripFlowApi.selectedPlaces(planId),
    ])
      .then(([saved, selected]) => {
        if (!active) return;

        setPlan(saved);

        setPlaces(selected.places);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(errorMessage(caught));
        }
      });

    return () => {
      active = false;
      mounted.current = false;
    };
  }, [planId, valid, retry]);

  // ========================================================
  // 12. XÓA ĐỊA ĐIỂM HOẶC TẠO LỊCH TRÌNH
  // ========================================================

  async function submit(
    action: number | 'generate',
  ) {
    if (
      !valid ||
      !plan ||
      !editable ||
      submitting.current ||
      !places.length
    ) {
      return;
    }

    submitting.current = true;

    setPending(action);

    setActionError(null);

    try {
      // ====================================================
      // XÓA ĐỊA ĐIỂM KHỎI DANH SÁCH ĐÃ CHỌN
      // ====================================================

      if (typeof action === 'number') {

        await tripFlowApi.removePlace(
          planId,
          action,
        );

        // Chỉ cập nhật giao diện khi Backend đã xóa thành công
        if (mounted.current) {
          setPlaces((list) =>
            list.filter(
              (place) => place.placeId !== action,
            ),
          );
        }

        return;
      }

      // ====================================================
      // GỌI BACKEND TỰ ĐỘNG PHÂN BỔ ĐỊA ĐIỂM
      // ====================================================

      const generated = await tripFlowApi.generate(
        planId,
        {
          title: plan.title,

          notes:
            'Lịch trình được tạo từ các địa điểm bạn đã chọn.',
        },
      );

      // Người dùng đã rời trang thì không tự chuyển trang nữa
      if (!mounted.current) return;

      // ====================================================
      // LẤY DANH SÁCH CẢNH BÁO BACKEND TRẢ VỀ
      // ====================================================

      const warnings = (generated.warnings ?? [])

        .filter(
          (line) => typeof line === 'string',
        )

        .map(
          (line) => line.trim(),
        )

        .filter(Boolean);

      // ====================================================
      // CHUYỂN CẢNH BÁO SANG MÀN HÌNH LỊCH TRÌNH
      // ====================================================

      await navigate(
        `${CLIENT_ROUTES.ITINERARY}?planId=${generated.planId}`,
        {
          state: {

            // Đảm bảo cảnh báo thuộc đúng kế hoạch
            planId: generated.planId,

            // Đảm bảo cảnh báo thuộc đúng phiên bản lịch
            itineraryId: generated.itineraryId,

            // Loại bỏ các cảnh báo trùng nội dung
            generationWarnings: [
              ...new Set(warnings),
            ],
          },
        },
      );

    } catch (caught: unknown) {

      if (mounted.current) {
        setActionError(
          errorMessage(caught),
        );
      }

    } finally {

      submitting.current = false;

      if (mounted.current) {
        setPending(null);
      }
    }
  }

  // ========================================================
  // 13. GIAO DIỆN
  // ========================================================

  return (
    <div className="mx-auto max-w-3xl pb-32 md:pb-4">

      <NoticeToast message={notice} />

      {/* HEADER */}
      <PageBar
        title="Kế hoạch của tôi"

        subtitle={plan?.destination}

        backTo={
          editable
            ? suggestions
            : CLIENT_ROUTES.TRIPS
        }

        actions={
          editable && !busy ? (
            <Link
              to={suggestions}
              className="rounded-full bg-white px-3 py-2 text-xs font-bold text-[#0E7490]"
            >
              Thêm địa điểm
            </Link>
          ) : undefined
        }
      />

      {/* ĐANG TẢI DỮ LIỆU */}
      {!plan && !error && (
        <p
          role="status"
          className="rounded-2xl bg-white p-6 text-center text-sm text-[#0E7490]"
        >
          Đang tải các địa điểm đã chọn…
        </p>
      )}

      {/* LỖI TẢI DỮ LIỆU */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{error}</p>

          <div className="mt-3 flex flex-wrap gap-4 font-bold text-[#0E7490]">

            {valid && (
              <button
                type="button"

                onClick={() => {
                  setError(null);

                  setRetry(
                    (n) => n + 1,
                  );
                }}
              >
                Thử lại
              </button>
            )}

            <Link
              to={CLIENT_ROUTES.TRIP_PLAN}
            >
              Tạo kế hoạch mới
            </Link>
          </div>
        </div>
      )}

      {/* NỘI DUNG KẾ HOẠCH */}
      {plan && !error && (
        <>

          {/* THÔNG TIN VÀ CẢNH BÁO */}
          <PlanSummary
            plan={plan}
            places={places}
          />

          {/* TIÊU ĐỀ DANH SÁCH */}
          <div className="mb-4 mt-6 flex items-center justify-between">

            <h2 className="text-xl font-extrabold text-[#13364A]">
              Địa điểm đã chọn
            </h2>

            <span className="rounded-full bg-[#D3F5F9] px-3 py-1 text-sm font-bold text-[#0E7490]">
              {places.length}
            </span>
          </div>

          {/* DANH SÁCH RỖNG */}
          {places.length === 0 ? (

            <div className="rounded-2xl bg-white px-5 py-8 text-center">

              <Icon
                name="location_off"
                className="text-4xl text-[#0891B2]"
              />

              <p className="mt-2 font-bold text-[#13364A]">
                Chưa có địa điểm nào
              </p>

              {editable && (
                <p className="mt-2 text-sm text-[#506581]">
                  Hãy thêm ít nhất một địa điểm
                  để tạo lịch trình.
                </p>
              )}
            </div>

          ) : (

            // DANH SÁCH CÁC ĐỊA ĐIỂM ĐÃ CHỌN
            <ul className="grid gap-3">

              {places.map((place) => {

                const detail =
                  `${suggestionPath(
                    String(place.placeId),
                  )}?planId=${planId}`;

                return (
                  <li
                    key={place.placeId}
                    className="flex gap-3 rounded-2xl border border-[#ECEEFA] bg-white p-3 shadow-sm"
                  >

                    {/* HÌNH ẢNH ĐỊA ĐIỂM */}
                    <Link
                      to={detail}

                      aria-label={`Xem chi tiết ${place.name}`}

                      className="relative flex min-h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#E4F6F8] sm:w-28"
                    >
                      {place.imageUrl ? (

                        <img
                          src={place.imageUrl}
                          alt=""
                          loading="lazy"
                          className="absolute inset-0 h-full w-full object-cover"
                        />

                      ) : (

                        <Icon
                          name="landscape"
                          className="text-4xl text-[#70B4BB]"
                        />
                      )}
                    </Link>

                    {/* NỘI DUNG ĐỊA ĐIỂM */}
                    <div className="min-w-0 flex-1">

                      <div className="flex items-start justify-between gap-1">

                        {/* TÊN ĐỊA ĐIỂM */}
                        <Link
                          to={detail}
                          className="line-clamp-2 break-words text-[15px] font-bold text-[#13364A]"
                        >
                          {place.name}
                        </Link>

                        {/* NÚT XÓA */}
                        {editable && (
                          <button
                            type="button"

                            disabled={busy}

                            aria-label={`Bỏ ${place.name} khỏi kế hoạch`}

                            onClick={() =>
                              setRemoving(place)
                            }

                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0F1FF] text-[#13364A] disabled:opacity-50"
                          >
                            <Icon
                              name={
                                pending === place.placeId
                                  ? 'hourglass_empty'
                                  : 'delete'
                              }

                              className="text-xl"
                            />
                          </button>
                        )}
                      </div>

                      {/* ĐỊA CHỈ */}
                      <p className="mt-1 line-clamp-2 text-xs text-[#506581]">
                        {place.address ||
                          place.province ||
                          'Chưa cập nhật địa chỉ'}
                      </p>

                      {/* DANH MỤC VÀ CẢNH BÁO TỌA ĐỘ */}
                      <div className="mt-2 flex flex-wrap gap-1 text-[11px] font-medium">

                        {place.categoryName && (
                          <span className="rounded-full bg-[#F0F1FF] px-2 py-1 text-[#516987]">
                            {place.categoryName}
                          </span>
                        )}

                        {!hasCoordinates(place) && (
                          <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-800">
                            Thiếu tọa độ
                          </span>
                        )}
                      </div>

                      {/* PHƯƠNG TIỆN GỢI Ý */}
                      {place.transportSuggestion && (

                        <p className="mt-2 text-xs text-[#0E7490]">
                          {
                            transportLabels[
                              place.transportSuggestion
                              ]
                          }
                        </p>
                      )}

                      {/* GIÁ THAM KHẢO */}
                      <p className="mt-2 text-[13px] font-bold text-[#0E7490]">
                        {placeCost(
                          place,
                          plan.currency,
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* TỔNG CHI PHÍ THAM KHẢO */}
          {places.length > 0 && (
            <CostSummary
              places={places}
              currency={plan.currency}
            />
          )}

          {/* THANH THAO TÁC */}
          {editable ? (

            <div className="fixed inset-x-0 bottom-[62px] z-20 border-t border-[#EDF0F7] bg-white p-3 md:static md:mt-4 md:rounded-2xl md:border-0">

              {/* HIỂN THỊ LỖI API */}
              {actionError && (
                <p
                  role="alert"
                  className="mb-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {actionError}
                </p>
              )}

              {/* TRẠNG THÁI ĐANG XẾP LỊCH */}
              {generating && (
                <p
                  role="status"
                  className="mb-2 text-center text-xs text-[#0E7490]"
                >
                  Đang nhóm các điểm gần nhau
                  và kiểm tra giờ mở cửa…
                </p>
              )}

              <div
                className={
                  showTop
                    ? 'flex gap-2 pr-14 lg:pr-0'
                    : 'flex gap-2'
                }
              >

                {/* THÊM ĐỊA ĐIỂM */}
                <button
                  type="button"

                  disabled={busy}

                  onClick={() =>
                    navigate(suggestions)
                  }

                  className="min-h-12 flex-1 rounded-full bg-[#F0F1FF] px-2 text-xs font-bold text-[#13364A] disabled:opacity-50"
                >
                  Thêm địa điểm
                </button>

                {/* TỰ ĐỘNG TẠO LỊCH TRÌNH */}
                <button
                  type="button"

                  disabled={
                    busy || places.length === 0
                  }

                  onClick={() =>
                    void submit('generate')
                  }

                  className="min-h-12 flex-[1.2] rounded-full bg-[#0E7490] px-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {generating
                    ? 'Đang xếp lịch…'
                    : 'Tự động tạo lịch trình'}
                </button>
              </div>
            </div>

          ) : (

            // KẾ HOẠCH KHÔNG CÒN ĐƯỢC CHỈNH SỬA
            <div className="mt-4 rounded-2xl bg-white p-4 text-sm text-[#506581]">

              <p>
                Chỉ có thể đổi địa điểm và tạo lại lịch
                khi chuyến đi chưa bắt đầu và chưa bị hủy.
              </p>

              <Link
                to={CLIENT_ROUTES.TRIPS}
                className="mt-2 inline-block font-bold text-[#0E7490]"
              >
                Về danh sách chuyến đi
              </Link>
            </div>
          )}
        </>
      )}

      {/* HỘP THOẠI XÁC NHẬN XÓA */}
      {removing && (
        <ConfirmDialog
          title="Bỏ địa điểm đã chọn"

          message={`Bạn có chắc muốn bỏ “${removing.name}” khỏi kế hoạch?`}

          confirmLabel="Bỏ địa điểm"

          danger

          onConfirm={() =>
            void submit(removing.placeId)
          }

          onClose={() =>
            setRemoving(null)
          }
        />
      )}
    </div>
  );
}