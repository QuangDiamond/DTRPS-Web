import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '@/shared/components';
import { fallbackImageOnError, optimizeImageUrl } from '@/shared/utils/image';
import Pagination from '@/shared/components/Pagination';
import { errorMessage } from '@/client/api/http';
import { tripFlowApi, type TravelPlanResponse } from '@/client/api/tripFlowApi';
import { userApi } from '@/client/api/userApi';
import type { PlaceSummary } from '@/client/api/types';
import { CLIENT_ROUTES, favoritePlacePath } from '@/client/routePaths';
import { useTraveller } from '@/client/traveller/travellerContext';
import { canEditPlan, planStatusInfo } from '@/client/traveller/data/planStatus';
import { FormAlert, Spinner } from '@/client/ui/Blocks';
import { ConfirmDialog, Dialog, NoticeToast } from '@/client/ui/Overlay';
import { useNotice } from '@/client/ui/useNotice';

/** Dùng cùng khuôn PageResponse (items/total/page/size) của toàn dự án — 5 cột x 5 hàng/trang */
const PAGE_SIZE = 25;

type SortMode = 'recent' | 'name';
type GroupFilter = 'all' | 'lodging' | 'fnb' | 'attraction' | 'shopping';

const GROUP_FILTERS: GroupFilter[] = ['all', 'lodging', 'fnb', 'attraction', 'shopping'];

const GROUP_LABELS: Record<GroupFilter, string> = {
  all: 'Tất cả',
  lodging: 'Lưu trú',
  fnb: 'Ẩm thực',
  attraction: 'Vui chơi & Tham quan',
  shopping: 'Mua sắm & Đặc sản',
};

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: 'recent', label: 'Mới lưu gần đây' },
  { id: 'name', label: 'Tên A - Z' },
];

/** Khớp đúng rule ở Backend (TravelPlan.includesProvince): có recommendationOptions thì so theo
 * provinceCodes; không thì so chuỗi destination với tên/mã tỉnh của địa điểm. */
function placeMatchesPlan(place: PlaceSummary, plan: TravelPlanResponse): boolean {
  const provinceCodes = plan.recommendationOptions?.provinceCodes;
  const placeCode = place.province?.code?.trim().toLowerCase();
  const placeName = place.province?.name?.trim().toLowerCase();

  if (provinceCodes && provinceCodes.length > 0) {
    return Boolean(
      placeCode && provinceCodes.some((code) => code.trim().toLowerCase() === placeCode),
    );
  }

  const destination = plan.destination?.trim().toLowerCase();
  return Boolean(destination && (destination === placeName || destination === placeCode));
}

function FavoriteCard({
  place,
  onRemove,
  selected,
  onToggleSelect,
}: {
  place: PlaceSummary;
  onRemove: () => void;
  selected: boolean;
  onToggleSelect: () => void;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-[22px] bg-white ${
        selected ? 'ring-2 ring-[#0E7490]' : ''
      }`}
    >
      <Link to={favoritePlacePath(String(place.id))} className="block">
        <div className="relative h-[170px] bg-[#CEE7EA]">
          {place.coverUrl ? (
            <img
              src={optimizeImageUrl(place.coverUrl, 600)}
              onError={fallbackImageOnError(place.coverUrl)}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Icon name="image" className="text-[36px] text-white/70" />
            </div>
          )}
          <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-[10px] font-bold text-white">
            <Icon name="location_on" filled className="text-[13px]" />
            {place.province?.name ?? '—'}
          </span>
        </div>
      </Link>
      <button
        type="button"
        onClick={onToggleSelect}
        aria-pressed={selected}
        aria-label={selected ? 'Bỏ chọn địa điểm' : 'Chọn địa điểm để thêm vào chuyến đi'}
        className={`absolute top-3 left-3 flex h-9 w-9 items-center justify-center rounded-full border-2 ${
          selected
            ? 'border-[#0E7490] bg-[#0E7490] text-white'
            : 'border-white bg-white/70 text-transparent'
        }`}
      >
        <Icon name="check" filled className="text-[18px]" />
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Bỏ yêu thích"
        className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-white"
      >
        <Icon name="favorite" filled className="text-[20px] text-[#E5484D]" />
      </button>
      <div className="px-4 pt-3 pb-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-extrabold text-[#13364A]">{place.name}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-1 text-[11px]">
              <Icon name="star" filled className="text-[15px] text-[#E0A100]" />
              <b className="text-[#13364A]">{place.rating ?? 'Mới'}</b>
              <span className="text-[#72818C]">({place.reviewCount} đánh giá)</span>
            </p>
          </div>
          {place.category && (
            <div className="text-right">
              <p className="text-[10px] text-[#72818C]">Loại hình</p>
              <p className="max-w-[110px] truncate text-[13px] font-extrabold text-[#C2410C]">
                {place.category.name}
              </p>
              {(place.categories?.length ?? 0) > 1 && (
                <p className="max-w-[110px] truncate text-[11px] font-bold text-[#C2410C]/80">
                  +{' '}
                  {place.categories
                    ?.slice(1)
                    .map((type) => type.name)
                    .join(', ')}
                </p>
              )}
            </div>
          )}
        </div>
        <Link
          to={favoritePlacePath(String(place.id))}
          className="mt-3 flex h-11 items-center justify-center rounded-2xl bg-[#EBEDFF] text-[13px] font-bold text-[#13364A] hover:bg-[#DFE2FF]"
        >
          Xem chi tiết
        </Link>
      </div>
    </div>
  );
}

/** Địa điểm yêu thích — gọi GET /api/users/me/favorites, phân trang bằng PageResponse chung của BE */
export default function FavoritesPage() {
  const navigate = useNavigate();
  const { toggleFavorite } = useTraveller();
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [removing, setRemoving] = useState<PlaceSummary | null>(null);

  // Các địa điểm đang chọn để thêm vào chuyến đi (có sẵn hoặc tạo mới).
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [showPlanPicker, setShowPlanPicker] = useState(false);
  const [plans, setPlans] = useState<TravelPlanResponse[] | null>(null);
  const [plansLoading, setPlansLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [notice, showNotice] = useNotice();

  const toggleSelect = (id: number) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openPlanPicker = () => {
    setShowPlanPicker(true);
    setPlansLoading(true);
    tripFlowApi
      .plans()
      .then((result) => setPlans(result.filter(canEditPlan)))
      .catch((caught: unknown) => showNotice(errorMessage(caught)))
      .finally(() => setPlansLoading(false));
  };

  const addSelectedToPlan = async (plan: TravelPlanResponse) => {
    if (adding) return;

    const ids = [...selectedIds];
    const selectedPlaces = ids
      .map((id) => places.find((item) => item.id === id))
      .filter((item): item is PlaceSummary => item !== undefined);

    const matching = selectedPlaces.filter((place) => placeMatchesPlan(place, plan));
    const mismatched = selectedPlaces.filter((place) => !placeMatchesPlan(place, plan));

    if (matching.length === 0) {
      showNotice(
        `Không địa điểm nào thuộc ${plan.destination} (điểm đến của "${plan.title}") nên không thêm được. Hãy chọn chuyến đi khác hoặc địa điểm khác.`,
      );
      return;
    }

    setAdding(true);
    const results = await Promise.allSettled(
      matching.map((place) => tripFlowApi.addPlace(plan.planId, place.id)),
    );
    const failed = results.filter((item) => item.status === 'rejected').length;
    setAdding(false);
    setShowPlanPicker(false);
    setSelectedIds(new Set());

    const mismatchNote =
      mismatched.length > 0
        ? ` Đã bỏ qua ${mismatched.length} địa điểm không thuộc ${plan.destination}: ${mismatched
            .map((item) => item.name)
            .join(', ')}.`
        : '';

    navigate(`${CLIENT_ROUTES.TRIP_PLAN_SELECTED}?planId=${plan.planId}`, {
      state: {
        notice:
          (failed === 0
            ? `Đã thêm ${matching.length} địa điểm vào chuyến đi.`
            : `Đã thêm ${matching.length - failed}/${matching.length} địa điểm phù hợp.`) +
          mismatchNote,
      },
    });
  };

  const createFromSelection = () => {
    const ids = [...selectedIds];
    const favoriteProvinceCodes = [
      ...new Set(
        ids
          .map((id) => places.find((item) => item.id === id)?.province?.code)
          .filter((code): code is string => Boolean(code)),
      ),
    ];
    navigate(CLIENT_ROUTES.TRIP_PLAN, {
      state: { favoritePlaceIds: ids, favoriteProvinceCodes },
    });
  };

  // Đổi bộ lọc / sắp xếp thì về lại trang 1
  useEffect(() => {
    setPage(1);
  }, [groupFilter, sortMode]);

  // Đổi trang/bộ lọc/sắp xếp thì bỏ chọn (danh sách hiển thị đã đổi)
  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, groupFilter, sortMode]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    const timer = window.setTimeout(() => {
      userApi
        .favorites({ page: page - 1, size: PAGE_SIZE, group: groupFilter, sort: sortMode })
        .then((result) => {
          if (!active) return;
          setPlaces(result.items);
          setTotal(result.total);
        })
        .catch((failure: unknown) => active && setLoadError(errorMessage(failure)))
        .finally(() => active && setLoading(false));
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [page, groupFilter, sortMode]);

  // Vừa xoá hết mục cuối cùng của 1 trang sau trang đầu → lùi lại trang trước
  useEffect(() => {
    if (!loading && places.length === 0 && page > 1) {
      setPage((current) => current - 1);
    }
  }, [loading, places.length, page]);

  const handleRemove = (place: PlaceSummary) => {
    toggleFavorite(String(place.id));
    setPlaces((current) => current.filter((item) => item.id !== place.id));
    setTotal((current) => Math.max(0, current - 1));
    setRemoving(null);
    setSelectedIds((current) => {
      if (!current.has(place.id)) return current;
      const next = new Set(current);
      next.delete(place.id);
      return next;
    });
  };

  const hasActiveFilter = groupFilter !== 'all';

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
          <h1 className="text-[22px] font-extrabold text-[#13364A]">Địa điểm yêu thích</h1>
          <span className="text-[12px] font-semibold text-[#0891B2]">({total} điểm đã lưu)</span>
        </div>
      </div>

      {loadError && <FormAlert message={`Không tải được danh sách yêu thích: ${loadError}`} />}

      <div className="mt-3 flex items-center justify-between">
        <span className="flex items-center gap-1 text-[12px] text-[#72818C]">
          <Icon name="sort" className="text-[17px]" />
          Sắp xếp:
        </span>
        <div className="relative">
          <select
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as SortMode)}
            aria-label="Sắp xếp"
            className="cursor-pointer appearance-none rounded-full bg-white py-1.5 pr-8 pl-3 text-[12px] font-bold text-[#13364A] focus:outline-none"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <Icon
            name="expand_more"
            className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[18px] text-[#13364A]"
          />
        </div>
      </div>

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {GROUP_FILTERS.map((id) => {
          const selected = id === groupFilter;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setGroupFilter(id)}
              aria-pressed={selected}
              className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-bold ${
                selected ? 'bg-[#0E7490] text-white' : 'bg-white text-[#13364A]'
              }`}
            >
              {GROUP_LABELS[id]}
            </button>
          );
        })}
      </div>

      {loading ? (
        <Spinner />
      ) : places.length > 0 ? (
        <>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {places.map((place) => (
              <FavoriteCard
                key={place.id}
                place={place}
                onRemove={() => setRemoving(place)}
                selected={selectedIds.has(place.id)}
                onToggleSelect={() => toggleSelect(place.id)}
              />
            ))}
          </div>
          {total > PAGE_SIZE && (
            <div className="mt-4 overflow-hidden rounded-[22px] bg-white">
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                totalItems={total}
                itemLabel="địa điểm"
                pageSizeOptions={[PAGE_SIZE]}
                onPageChange={setPage}
                onPageSizeChange={() => {}}
                showSummary={false}
              />
            </div>
          )}
        </>
      ) : (
        <div className="mt-4 flex flex-col items-center rounded-[22px] bg-white px-6 py-10 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFE4E4]">
            <Icon name="favorite" className="text-[32px] text-[#E5484D]" />
          </span>
          <p className="mt-3 text-[15px] font-extrabold text-[#13364A]">
            {hasActiveFilter ? 'Không tìm thấy địa điểm phù hợp' : 'Chưa có địa điểm yêu thích'}
          </p>
          <p className="mt-1 text-[12px] text-[#72818C]">
            {hasActiveFilter
              ? 'Thử chọn danh mục khác.'
              : 'Bấm vào biểu tượng trái tim ở màn Khám phá để lưu địa điểm.'}
          </p>
          {!hasActiveFilter && (
            <Link
              to={CLIENT_ROUTES.EXPLORE}
              className="mt-4 rounded-2xl bg-[#0E7490] px-5 py-3 text-[13px] font-bold text-white"
            >
              Khám phá ngay
            </Link>
          )}
        </div>
      )}

      {total > 0 && (
        <div className="mt-5 flex flex-col gap-3 rounded-[22px] bg-[#E1FAFD] p-4 md:flex-row md:items-center">
          <div className="flex flex-1 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0E7490] text-white">
              <Icon name="rocket_launch" className="text-[22px]" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold text-[#13364A]">Sẵn sàng lên đường?</p>
              <p className="mt-0.5 text-[11px] text-[#5D7782]">
                {selectedIds.size > 0
                  ? `Đã chọn ${selectedIds.size} địa điểm — thêm vào chuyến đi có sẵn hoặc tạo chuyến đi mới.`
                  : 'Bấm vào ô tròn trên mỗi địa điểm để chọn, rồi thêm vào chuyến đi hoặc tạo chuyến đi mới từ đây.'}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={openPlanPicker}
              disabled={selectedIds.size === 0}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-white px-4 text-[13px] font-bold text-[#0E7490] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="playlist_add" className="text-[18px]" />
              Thêm vào chuyến đi có sẵn
            </button>
            <button
              type="button"
              onClick={createFromSelection}
              disabled={selectedIds.size === 0}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#0E7490] px-5 text-[13px] font-bold text-white hover:bg-client-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              Tạo chuyến đi mới
              <Icon name="arrow_forward" className="text-[18px]" />
            </button>
          </div>
        </div>
      )}

      {showPlanPicker && (
        <Dialog label="Chọn chuyến đi để thêm địa điểm" onClose={() => setShowPlanPicker(false)}>
          <div className="p-5">
            <h2 className="text-[16px] font-extrabold text-[#13364A]">Thêm vào chuyến đi nào?</h2>
            <p className="mt-1 text-[12px] text-[#72818C]">
              {selectedIds.size} địa điểm đã chọn sẽ được thêm vào chuyến đi bạn chọn bên dưới. Chỉ
              địa điểm cùng tỉnh/thành với chuyến đi mới thêm được — địa điểm khác tỉnh sẽ được báo
              rõ và bỏ qua.
            </p>
            <div className="mt-4 max-h-[50vh] overflow-y-auto">
              {plansLoading ? (
                <Spinner />
              ) : !plans || plans.length === 0 ? (
                <p className="rounded-2xl bg-[#F8F8FF] p-4 text-center text-[12px] text-[#72818C]">
                  Bạn chưa có chuyến đi nào còn sửa được (Bản nháp/Đã lên kế hoạch).
                </p>
              ) : (
                <ul className="grid gap-2">
                  {plans.map((item) => (
                    <li key={item.planId}>
                      <button
                        type="button"
                        disabled={adding}
                        onClick={() => void addSelectedToPlan(item)}
                        className="flex w-full items-center justify-between gap-2 rounded-2xl border border-[#E3E7F0] p-3 text-left hover:border-[#0891B2] disabled:opacity-50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-extrabold text-[#13364A]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#72818C]">
                            {item.destination} · {item.startDate} – {item.endDate}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${
                            planStatusInfo(item.status).className
                          }`}
                        >
                          {planStatusInfo(item.status).label}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Dialog>
      )}

      {removing && (
        <ConfirmDialog
          title="Bỏ yêu thích"
          message={`Xoá "${removing.name}" khỏi danh sách yêu thích?`}
          confirmLabel="Xoá"
          danger
          onConfirm={() => handleRemove(removing)}
          onClose={() => setRemoving(null)}
        />
      )}

      <NoticeToast message={notice} />
    </div>
  );
}
