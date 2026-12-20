import { useEffect, useMemo, useRef, useState } from 'react';

import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { Icon } from '@/shared/components';
import { errorMessage } from '@/client/api/http';
import { referenceApi } from '@/client/api/referenceApi';
import type { ReferenceItem } from '@/client/api/types';
import { userApi } from '@/client/api/userApi';

import {
  tripFlowApi,
  toAiTripPlace,
  type AiRecommendationResponse,
  type PartnerPlace,
  type TravelPlanResponse,
  type TripPlace,
} from '@/client/api/tripFlowApi';

import { CLIENT_ROUTES, suggestionPath } from '@/client/routePaths';
import TravelMap, { type TravelMapHandle } from '@/client/traveller/components/TravelMap';
import PageBar from '@/client/ui/PageBar';

const FLOW_STEPS = 6;
const CURRENT_FLOW_STEP = 3;
const PAGE_SIZE = 3;
const recommendationGroups = [
  { id: 'places', title: 'Địa điểm' },
  { id: 'food', title: 'Ăn uống' },
  { id: 'lodging', title: 'Nghỉ ngơi' },
] as const;

function recommendationGroup(place: TripPlace) {
  if (place.categoryGroup === 'fnb') return 'food';
  if (place.categoryGroup === 'lodging') return 'lodging';
  return 'places';
}


const CACHE_PREFIX = 'smarttravel.suggestions.grouped-cache.';
const SCROLL_PREFIX = 'smarttravel.suggestions.scroll.';

interface SuggestionsCache {
  plan: TravelPlanResponse;
  places: TripPlace[];
  aiSummary: AiRecommendationResponse | null;
  selectedIds: number[];
  partners: PartnerPlace[];
  favoriteIds: number[];
}

/** Đọc danh sách gợi ý đã cache theo planId để quay lại (Back) render ngay không hiện loading. */
function readSuggestionsCache(planId: number): SuggestionsCache | null {
  try {
    const raw = sessionStorage.getItem(`${CACHE_PREFIX}${planId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SuggestionsCache;
    if (!parsed?.plan || !Array.isArray(parsed.places)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Lưu danh sách gợi ý của planId vào sessionStorage. */
function writeSuggestionsCache(planId: number, data: SuggestionsCache) {
  try {
    sessionStorage.setItem(`${CACHE_PREFIX}${planId}`, JSON.stringify(data));
  } catch {
    // Bỏ qua an toàn nếu sessionStorage đầy hoặc bị chặn
  }
}

/** Lưu vị trí cuộn dọc trước khi chuyển sang trang chi tiết địa điểm. */
function saveScrollPosition(planId: number) {
  try {
    sessionStorage.setItem(`${SCROLL_PREFIX}${planId}`, String(window.scrollY));
  } catch {
    // Bỏ qua an toàn
  }
}

/** Lấy và xóa vị trí cuộn đã lưu để khôi phục 1 lần khi Back về danh sách. */
function consumeScrollPosition(planId: number): number | null {
  try {
    const key = `${SCROLL_PREFIX}${planId}`;
    const raw = sessionStorage.getItem(key);
    if (raw === null) return null;
    sessionStorage.removeItem(key);
    const y = Number(raw);
    return Number.isFinite(y) && y >= 0 ? y : null;
  } catch {
    return null;
  }
}

const hasCoordinate = (
  place: TripPlace,
): place is TripPlace & { latitude: number; longitude: number } =>
  typeof place.latitude === 'number' &&
  Number.isFinite(place.latitude) &&
  place.latitude >= -90 &&
  place.latitude <= 90 &&
  typeof place.longitude === 'number' &&
  Number.isFinite(place.longitude) &&
  place.longitude >= -180 &&
  place.longitude <= 180;

const priceLabel = (place: TripPlace) => {
  if (place.estimatedCost === null) return 'Chưa có giá tham khảo';
  if (place.estimatedCost === 0) return 'Miễn phí';

  return `${new Intl.NumberFormat('vi-VN').format(place.estimatedCost)} ${place.currency ?? 'VND'}`;
};

const tripDays = (plan: TravelPlanResponse) => {
  const start = Date.parse(`${plan.startDate}T00:00:00Z`);
  const end = Date.parse(`${plan.endDate}T00:00:00Z`);

  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    return 0;
  }

  return Math.max(0, Math.round((end - start) / 86_400_000) + 1);
};

/** Màu huy hiệu độ phù hợp: ≥75 rất phù hợp, ≥55 phù hợp, còn lại có thể bạn thích. */
const matchColor = (percent: number) =>
  percent >= 75 ? 'bg-[#0891B2]' : percent >= 55 ? 'bg-[#2E8B57]' : 'bg-[#6B7C89]';

function PlaceCard({
  place,
  index,
  planId,
  selected,
  active,
  busy,
  favorite = false,
  tone = 'teal',
  onHover,
  onNavigateDetail,
  onToggle,
}: {
  place: TripPlace;
  index: number;
  planId: number;
  selected: boolean;
  active: boolean;
  busy: boolean;
  favorite?: boolean;
  tone?: 'teal' | 'rose';
  onHover: () => void;
  onNavigateDetail: () => void;
  onToggle: () => void;
}) {
  const [showWhy, setShowWhy] = useState(false);
  const isRose = tone === 'rose';

  return (
    /* Hiệu ứng thẻ nổi nhẹ (lift) + đổ bóng mượt khi rê chuột */
    <div
      id={isRose ? undefined : `suggestion-${place.placeId}`}
      onMouseEnter={onHover}
      className={`group relative flex min-w-0 flex-col overflow-hidden rounded-[18px] border bg-white shadow-[0_3px_9px_rgba(8,47,73,0.07)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        isRose
          ? active
            ? 'border-[#E11D48] ring-1 ring-[#FDA4AF]'
            : 'border-[#FECDD3]'
          : active
            ? 'border-[#0891B2]'
            : 'border-[#E7EBEF]'
      }`}
    >
      <Link
        to={`${suggestionPath(String(place.placeId))}?planId=${planId}`}
        onClick={onNavigateDetail}
        className="block"
        aria-label={`Xem chi tiết ${place.name}`}
      >
        <div
          className={`relative h-[140px] overflow-hidden ${isRose ? 'bg-[#FFE4E6]' : 'bg-[#DBEEF0]'}`}
        >
          {place.imageUrl ? (
            <img
              src={place.imageUrl}
              alt={place.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-[#E4F6F8]">
              <Icon name="landscape" className="text-[47px] text-[#70B4BB]" />
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />

          {/* Nhãn nhận diện địa điểm người dùng đã thả tim Yêu thích */}
          {favorite && (
            <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-[#FFE4E6]/95 px-2.5 py-1 text-[10.5px] font-extrabold text-[#BE123C] shadow-sm">
              <Icon name="favorite" filled className="text-[13px] text-[#E11D48]" />
              Yêu thích
            </span>
          )}

          <span
            className={`absolute bottom-2 left-2 max-w-[90%] truncate rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold ${
              isRose ? 'text-[#BE123C]' : 'text-[#0E7490]'
            }`}
          >
            {place.categoryName ?? 'Địa điểm du lịch'}
          </span>

          {place.aiMatchPercent !== undefined && (
            <span
              className={`absolute right-2 top-2 flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-white shadow ${matchColor(place.aiMatchPercent)}`}
            >
              <Icon name="auto_awesome" className="text-[13px]" />
              {place.aiMatchPercent}% phù hợp
            </span>
          )}
        </div>

        <div className="px-3 pb-2 pt-3">
          <p className="line-clamp-2 min-h-9 text-[13px] font-extrabold leading-[18px] text-[#13364A]">
            {place.name}
          </p>

          <p className="mt-1 flex items-start gap-1 text-[11px] text-[#72818C]">
            <Icon name="location_on" className="shrink-0 text-[15px]" />

            <span className="line-clamp-2">
              {place.address || place.province || 'Chưa có địa chỉ'}
            </span>
          </p>

          <p
            className={`mt-2 text-[12px] font-extrabold ${isRose ? 'text-[#BE123C]' : 'text-[#0891B2]'}`}
          >
            {priceLabel(place)}
          </p>

          <p className="mt-1 text-[10px] text-[#8C9AA3]">
            {place.aiRank !== undefined
              ? `${place.aiMatchLabel ?? 'Gợi ý'} · Xếp hạng #${place.aiRank}`
              : `Địa điểm đã chọn #${index + 1}`}
          </p>
        </div>
      </Link>

      {/* VÌ SAO GỢI Ý: lý do + lưu ý cho từng địa điểm */}
      {((place.aiReasons?.length ?? 0) > 0 || (place.aiCautions?.length ?? 0) > 0) && (
        <div className="px-3">
          <button
            type="button"
            onClick={() => setShowWhy((open) => !open)}
            aria-expanded={showWhy}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
              isRose
                ? 'bg-[#FFF1F2] text-[#BE123C] hover:bg-[#FFE4E6]'
                : 'bg-[#F1F9FA] text-[#0E7490] hover:bg-[#E2F4F6]'
            }`}
          >
            <span className="flex items-center gap-1">
              <Icon name="lightbulb" className="text-[15px]" />
              Vì sao gợi ý?
            </span>
            <Icon name={showWhy ? 'expand_less' : 'expand_more'} className="text-[17px]" />
          </button>

          {showWhy && (
            <ul className="mt-2 space-y-1.5 text-[11px] leading-4">
              {place.aiReasons?.map((reason) => (
                <li key={reason} className="flex items-start gap-1.5 text-[#13364A]">
                  <Icon
                    name="check_circle"
                    className={`mt-px shrink-0 text-[14px] ${isRose ? 'text-[#E11D48]' : 'text-[#0891B2]'}`}
                  />
                  <span>{reason}</span>
                </li>
              ))}
              {place.aiCautions?.map((caution) => (
                <li key={caution} className="flex items-start gap-1.5 text-amber-800">
                  <Icon name="warning" className="mt-px shrink-0 text-[14px] text-amber-600" />
                  <span>{caution}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-auto px-3 pb-3 pt-1">
        {/* Hiệu ứng nhún nhẹ (active:scale-95) khi bấm chọn địa điểm */}
        <button
          type="button"
          disabled={busy}
          onClick={onToggle}
          aria-pressed={selected}
          className={`flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-[11px] font-extrabold transition-all active:scale-95 disabled:cursor-wait disabled:opacity-60 ${
            isRose
              ? selected
                ? 'bg-[#FFE4E6] text-[#BE123C] hover:bg-[#FECDD3]'
                : 'bg-[#E11D48] text-white hover:bg-[#BE123C]'
              : selected
                ? 'bg-[#D9F3F6] text-[#0E7490] hover:bg-[#C3EAEE]'
                : 'bg-[#0E7490] text-white hover:bg-[#0891B2]'
          }`}
        >
          <Icon
            name={busy ? 'hourglass_empty' : selected ? 'check_circle' : 'add'}
            className="text-[18px]"
          />

          {busy ? 'Đang cập nhật...' : selected ? 'Đã chọn · Bỏ chọn' : 'Thêm vào kế hoạch'}
        </button>
      </div>
    </div>
  );
}

/** Thẻ gọn trong cột "Đối tác đã xác minh" (không chấm % phù hợp). */
function PartnerCard({
  place,
  planId,
  selected,
  busy,
  onNavigateDetail,
  onToggle,
}: {
  place: PartnerPlace;
  planId: number;
  selected: boolean;
  busy: boolean;
  onNavigateDetail: () => void;
  onToggle: () => void;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-[#C7DEE8] bg-white p-3 shadow-sm">
      <Link
        to={`${suggestionPath(String(place.placeId))}?planId=${planId}`}
        className="flex min-w-0 items-start gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-[#0891B2]"
        onClick={onNavigateDetail}
        aria-label={`Xem chi tiết ${place.name}`}
      >
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#DBEEF0]">
          {place.coverUrl ? (
            <img src={place.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <Icon name="storefront" className="text-[18px] text-[#0E7490]" />
          )}
        </span>
        <span className="min-w-0">
          <span className="block break-words text-sm font-extrabold leading-tight text-[#13364A]">{place.name}</span>
          <span className="mt-0.5 block break-words text-xs text-[#506581]">{place.businessName}</span>
          {place.categoryName && <span className="mt-1 block text-[11px] font-semibold text-[#0E7490]">{place.categoryName}</span>}
        </span>
      </Link>
      {place.address && (
        <p className="mt-2 flex items-start gap-1.5 text-xs leading-4 text-[#506581]">
          <Icon name="location_on" className="shrink-0 text-[15px]" />
          <span className="break-words">{place.address}</span>
        </p>
      )}
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#506581]">
        <Icon name="star" filled className="text-[15px] text-[#B77900]" />
        {place.rating === null ? 'Chưa có đánh giá' : `${place.rating}/5 · ${place.reviewCount} đánh giá`}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={onToggle}
        aria-pressed={selected}
        aria-label={selected ? `Bỏ chọn ${place.name}` : `Chọn ${place.name}`}
        className={`mt-2.5 flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold disabled:opacity-50 ${
          selected ? 'bg-[#0E7490] text-white' : 'bg-[#E1F9FB] text-[#0E7490]'
        }`}
      >
        <Icon name={selected ? 'check' : 'add'} className="text-[17px]" />
        {selected ? 'Đã chọn · Bỏ chọn' : 'Thêm vào kế hoạch'}
      </button>
    </article>
  );
}

/** Thẻ ngang gọn trong khối "Yêu thích của bạn" ở đầu cột giữa — cùng kích thước PartnerCard, giữ % phù hợp. */
function FavoriteCompactCard({
  place,
  planId,
  selected,
  busy,
  onHover,
  onNavigateDetail,
  onToggle,
}: {
  place: TripPlace;
  planId: number;
  selected: boolean;
  busy: boolean;
  onHover: () => void;
  onNavigateDetail: () => void;
  onToggle: () => void;
}) {
  return (
    /* Hiệu ứng thẻ Yêu thích nổi nhẹ + zoom ảnh khi rê chuột */
    <div
      onMouseEnter={onHover}
      className="group flex min-w-0 flex-col rounded-2xl border border-[#FECDD3] bg-white p-2.5 shadow-[0_3px_9px_rgba(190,18,60,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
    >
      <Link
        to={`${suggestionPath(String(place.placeId))}?planId=${planId}`}
        onClick={onNavigateDetail}
        className="flex min-w-0 gap-2.5"
        aria-label={`Xem chi tiết ${place.name}`}
      >
        <div className="h-18 w-18 shrink-0 overflow-hidden rounded-xl bg-[#FFE4E6]">
          {place.imageUrl ? (
            <img
              src={place.imageUrl}
              alt={place.name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <Icon name="favorite" filled className="text-[26px] text-[#FDA4AF]" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[13px] font-extrabold leading-4.25 text-[#13364A]">
            {place.name}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {place.aiMatchPercent !== undefined && (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white ${matchColor(place.aiMatchPercent)}`}
              >
                <Icon name="auto_awesome" className="text-[12px]" />
                {place.aiMatchPercent}% phù hợp
              </span>
            )}
            {place.categoryName && (
              <span className="truncate rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-bold text-[#BE123C]">
                {place.categoryName}
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-[11px] font-bold text-[#BE123C]">{priceLabel(place)}</p>
        </div>
      </Link>

      {(place.address || place.province) && (
        <p className="mt-2 flex items-start gap-1 text-[11px] text-[#72818C]">
          <Icon name="location_on" className="shrink-0 text-[14px]" />
          <span className="line-clamp-1">{place.address || place.province}</span>
        </p>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={onToggle}
        aria-pressed={selected}
        className={`mt-2 flex h-9 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-extrabold transition-all active:scale-95 disabled:cursor-wait disabled:opacity-60 ${
          selected
            ? 'bg-[#FFE4E6] text-[#BE123C] hover:bg-[#FECDD3]'
            : 'bg-[#E11D48] text-white hover:bg-[#BE123C]'
        }`}
      >
        <Icon name={selected ? 'check_circle' : 'add'} className="text-[17px]" />
        {selected ? 'Đã chọn · Bỏ chọn' : 'Thêm vào kế hoạch'}
      </button>
    </div>
  );
}

/**
 * Danh sách địa điểm thật từ Backend.
 * Hiện lấy từ catalogue, chưa phải AI Embedding.
 */
export default function SuggestedPlacesPage() {
  const [searchParams] = useSearchParams();
  const planId = Number(searchParams.get('planId') ?? '');
  return <SuggestedPlacesContent key={planId} planId={planId} />;
}

function SuggestedPlacesContent({ planId }: { planId: number }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const validPlanId = Number.isSafeInteger(planId) && planId > 0;

  const tab = searchParams.get('tab') ?? 'all';
  const setTab = (value: 'all' | 'favorites') => {
    const next = new URLSearchParams(searchParams);
    if (value === 'favorites') next.set('tab', value);
    else next.delete('tab');
    next.delete('page');
    for (const group of recommendationGroups) {
      next.delete(`${group.id}Page`);
      next.delete(`${group.id}Category`);
    }
    setSearchParams(next, { replace: true });
    setActiveId(null);
  };

  function updateProvince(code: string) {
    const next = new URLSearchParams(searchParams);
    if (code) next.set('province', code);
    else next.delete('province');
    next.delete('page');
    for (const group of recommendationGroups) next.delete(`${group.id}Page`);
    setSearchParams(next, { replace: true });
    setActiveId(null);
  }

  function updateColumn(id: (typeof recommendationGroups)[number]['id'], category: string, page: number) {
    const next = new URLSearchParams(searchParams);
    const hasLegacyCategory = tab !== 'all' && tab !== 'favorites';
    if (category === 'all' && !hasLegacyCategory) next.delete(`${id}Category`);
    else next.set(`${id}Category`, category);
    next.set(`${id}Page`, String(page));
    setSearchParams(next, { replace: true });
  }
  // Khởi tạo tức thì từ sessionStorage cache (nếu có) để Back về render ngay không hiện loading
  const initialCache = useMemo(
    () => (validPlanId ? readSuggestionsCache(planId) : null),
    [planId, validPlanId],
  );

  const mapRef = useRef<TravelMapHandle>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState<TravelPlanResponse | null>(() => initialCache?.plan ?? null);

  const provinceCodes = plan?.recommendationOptions?.provinceCodes;
  const hasMultipleProvinces = (provinceCodes?.length ?? 0) > 1;
  const [provinces, setProvinces] = useState<ReferenceItem[]>([]);
  const [provinceFilterError, setProvinceFilterError] = useState(false);

  useEffect(() => {
    if (!hasMultipleProvinces) return;
    let active = true;
    setProvinceFilterError(false);
    referenceApi.provinces()
      .then((items) => { if (active) setProvinces(items); })
      .catch(() => { if (active) setProvinceFilterError(true); });
    return () => { active = false; };
  }, [hasMultipleProvinces]);

  const tripProvinces = hasMultipleProvinces
    ? provinces.filter((province) => provinceCodes?.includes(province.code))
    : [];
  const activeProvince = tripProvinces.find((province) => province.code === searchParams.get('province'));
  const activeProvinceCode = activeProvince?.code;
  const activeProvinceName = activeProvince?.name.trim().toLowerCase();

  const [places, setPlaces] = useState<TripPlace[]>(() => initialCache?.places ?? []);

  const [aiSummary, setAiSummary] = useState<AiRecommendationResponse | null>(
    () => initialCache?.aiSummary ?? null,
  );

  const [selectedIds, setSelectedIds] = useState<Set<number>>(
    () => new Set(initialCache?.selectedIds ?? []),
  );

  // Cột riêng: địa điểm do đối tác đã xác minh đăng ký tại điểm đến.
  const [partners, setPartners] = useState<PartnerPlace[]>(() => initialCache?.partners ?? []);
  // Danh sách ID địa điểm người dùng đã lưu Yêu thích để ưu tiên hiển thị tại tỉnh đến.
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(
    () => new Set(initialCache?.favoriteIds ?? []),
  );

  const [activeId, setActiveId] = useState<string | null>(null);

  const pendingPlaceIds = useRef(new Set<number>());
  const [busyPlaceIds, setBusyPlaceIds] = useState<Set<number>>(() => new Set());
  const selectionChanges = useRef(new Map<number, { selected: boolean; version: number }>());
  const selectionVersion = useRef(0);
  const basketUpdating = busyPlaceIds.size > 0;

  const [loading, setLoading] = useState(() => !initialCache);

  const [error, setError] = useState<string | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);

  const [retryCount, setRetryCount] = useState(0);
  // Hiệu ứng giỏ "Đã chọn" nảy bật (pop) mỗi khi người dùng thêm địa điểm mới vào kế hoạch
  const [basketPop, setBasketPop] = useState(false);
  const prevSelectedCountRef = useRef(selectedIds.size);

  useEffect(() => {
    if (selectedIds.size > prevSelectedCountRef.current) {
      setBasketPop(true);
      const timer = window.setTimeout(() => setBasketPop(false), 260);
      prevSelectedCountRef.current = selectedIds.size;
      return () => window.clearTimeout(timer);
    }
    prevSelectedCountRef.current = selectedIds.size;
  }, [selectedIds.size]);

  // ==========================================
  // LẤY KẾ HOẠCH, ĐỊA ĐIỂM VÀ GIỎ TỪ BACKEND (HOẶC CACHE)
  // ==========================================

  useEffect(() => {
    if (!validPlanId) {
      setError('Không có planId hợp lệ. Hãy tạo kế hoạch trước.');
      setLoading(false);
      return;
    }

    let active = true;

    // Lấy kết quả vừa tạo từ trang Generating nếu có.
    const navigationState = location.state as {
      recommendation?: AiRecommendationResponse;
    } | null;

    const preloaded =
      retryCount === 0 &&
      navigationState?.recommendation?.planId === planId &&
      Array.isArray(navigationState.recommendation.items)
        ? navigationState.recommendation
        : null;

    // Nếu đã có cache sessionStorage cho planId này (và không phải reload mới từ Generating / Thử lại)
    // thì dùng ngay cache, không bật loading và không gọi lại API /recommended-places.
    const cached = retryCount === 0 && !preloaded ? readSuggestionsCache(planId) : null;
    if (cached) {
      setPlan(cached.plan);
      setPlaces(cached.places);
      setAiSummary(cached.aiSummary);
      setSelectedIds(new Set(cached.selectedIds));
      setPartners(cached.partners);
      setFavoriteIds(new Set(cached.favoriteIds));
      setError(null);
      setLoading(false);

      // Đồng bộ ngầm trạng thái đã chọn & yêu thích phòng khi user vừa đổi ở trang chi tiết.
      const version = selectionVersion.current;
      Promise.all([
        tripFlowApi.selectedPlaces(planId).catch(() => null),
        userApi.favorites({ page: 0, size: 100 }).catch(() => null),
      ]).then(([selected, favRes]) => {
        if (!active) return;
        if (selected) {
          const next = new Set(selected.places.map((item) => item.placeId));
          // Phản hồi tải nền có thể cũ hơn các thay đổi vừa lưu.
          for (const [id, change] of selectionChanges.current) {
            if (change.version <= version) continue;
            if (change.selected) next.add(id);
            else next.delete(id);
          }
          setSelectedIds(next);
        }
        if (favRes) setFavoriteIds(new Set(favRes.items.map((item) => item.id)));
      });
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError(null);
    setActionError(null);
    setPlan(null);
    setPlaces([]);
    setAiSummary(null);
    setSelectedIds(new Set());

    Promise.all([
      // Travel Plan đã lưu.
      tripFlowApi.plan(planId),

      // Dùng kết quả có sẵn từ trang Generating, hoặc gọi API nếu chưa có cache.
      preloaded ? Promise.resolve(preloaded) : tripFlowApi.recommendedPlaces(planId),

      // Những địa điểm đã chọn trước đó.
      tripFlowApi.selectedPlaces(planId),

      // Lấy tên danh mục để hiển thị bằng tiếng Việt.
      referenceApi.categories().catch(() => []),

      // Cột đối tác & danh sách yêu thích (lỗi thì trả rỗng, không chặn danh sách gợi ý).
      tripFlowApi.partnerPlaces(planId).catch(() => [] as PartnerPlace[]),
      userApi.favorites({ page: 0, size: 100 }).catch(() => null),
    ])
      .then(([savedPlan, recommended, selected, groups, partnerList, favRes]) => {
        if (!active) return;

        const categoryNames = new Map(
          groups
            .flatMap((group) => [group, ...group.subtypes])
            .map((cat) => [cat.code, cat.name] as const),
        );

        // Chuyển dữ liệu về cấu trúc card Web đang dùng.
        const aiPlaces = recommended.items.map((item) => ({
          ...toAiTripPlace(item, savedPlan.destination),
          categoryName: categoryNames.get(item.categoryCode ?? '') ?? item.categoryCode,
        }));

        // Giữ các Place đã chọn để người dùng có thể bỏ chọn.
        const aiIds = new Set(aiPlaces.map((item) => item.placeId));

        const alreadySelected = selected.places.filter((item) => !aiIds.has(item.placeId));
        const groupByCategory = new Map(groups.flatMap((group) =>
          [group, ...group.subtypes].map((item) => [item.code, group.code] as const),
        ));
        const mergedPlaces = [...aiPlaces, ...alreadySelected].map((place) => ({
          ...place,
          categoryGroup: place.categoryGroup ?? groupByCategory.get(place.categoryCode ?? ''),
        }));
        const nextSelectedIds = selected.places.map((item) => item.placeId);
        const nextFavoriteIds = favRes ? favRes.items.map((item) => item.id) : [];

        setPlan(savedPlan);
        setAiSummary(recommended);
        setPlaces(mergedPlaces);
        setSelectedIds(new Set(nextSelectedIds));
        setPartners(partnerList);
        setFavoriteIds(new Set(nextFavoriteIds));

        writeSuggestionsCache(planId, {
          plan: savedPlan,
          places: mergedPlaces,
          aiSummary: recommended,
          selectedIds: nextSelectedIds,
          partners: partnerList,
          favoriteIds: nextFavoriteIds,
        });
      })
      .catch((caught: unknown) => {
        if (active) {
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
  }, [planId, validPlanId, retryCount, location.state]);

  // Luôn đồng bộ cache sessionStorage khi selectedIds / favoriteIds thay đổi trên trang.
  useEffect(() => {
    if (!validPlanId || !plan || plan.planId !== planId) return;
    writeSuggestionsCache(planId, {
      plan,
      places,
      aiSummary,
      selectedIds: Array.from(selectedIds),
      partners,
      favoriteIds: Array.from(favoriteIds),
    });
  }, [validPlanId, planId, plan, places, aiSummary, selectedIds, partners, favoriteIds]);

  // Khôi phục đúng vị trí scrollY sau khi danh sách từ cache render xong (khi Back từ trang chi tiết).
  useEffect(() => {
    if (!validPlanId || loading || !plan || plan.planId !== planId) return;
    const savedY = consumeScrollPosition(planId);
    if (savedY === null) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [validPlanId, planId, loading, plan]);

  const provincePlaces = useMemo(() => activeProvinceCode
    ? places.filter((place) => {
        const province = place.province?.trim().toLowerCase();
        return province === activeProvinceName || province === activeProvinceCode.toLowerCase();
      })
    : places, [places, activeProvinceCode, activeProvinceName]);

  // Các địa điểm Yêu thích nằm trong điểm đến của chuyến đi, ưu tiên % phù hợp cao nhất lên đầu.
  const favoritePlaces = useMemo(
    () =>
      provincePlaces
        .filter((place) => favoriteIds.has(place.placeId))
        .sort((a, b) => (b.aiMatchPercent ?? -1) - (a.aiMatchPercent ?? -1)),
    [provincePlaces, favoriteIds],
  );
  const topFavoritePlace = favoritePlaces[0] ?? null;
  const pageGroups = useMemo(() => recommendationGroups.map((group) => {
    const source = tab === 'favorites' ? favoritePlaces : provincePlaces;
    const all = source.filter((place) => recommendationGroup(place) === group.id);
    const categories = new Map<string, string>();
    for (const place of all) {
      categories.set(place.categoryCode ?? 'uncategorized', place.categoryName ?? 'Khác');
    }
    const requested = searchParams.get(`${group.id}Category`)
      ?? (tab !== 'all' && tab !== 'favorites' && categories.has(tab) ? tab : 'all');
    const category = categories.has(requested) ? requested : 'all';
    const filtered = category === 'all'
      ? all
      : all.filter((place) => (place.categoryCode ?? 'uncategorized') === category);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const requestedPage = Number(searchParams.get(`${group.id}Page`) ?? searchParams.get('page') ?? '1');
    const page = Number.isSafeInteger(requestedPage) ? Math.max(1, Math.min(requestedPage, totalPages)) : 1;
    return {
      ...group,
      categories,
      category,
      page,
      totalPages,
      count: filtered.length,
      items: filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    };
  }), [provincePlaces, favoritePlaces, searchParams, tab]);
  const pagePlaces = useMemo(() => pageGroups.flatMap((group) => group.items), [pageGroups]);

  const mapPlaces = useMemo(() => pagePlaces.filter(hasCoordinate), [pagePlaces]);

  const mapPoints = useMemo(
    () =>
      mapPlaces.map((place, index) => ({
        id: String(place.placeId),

        coordinate: [place.latitude, place.longitude] as [number, number],

        label: String(place.aiRank ?? index + 1),
        title: place.name,
      })),
    [mapPlaces],
  );

  const currentActive = mapPoints.some((point) => point.id === activeId) ? activeId : (mapPoints[0]?.id ?? null);

  const focusPlace = (place: TripPlace) => {
    setActiveId(String(place.placeId));

    if (hasCoordinate(place)) {
      mapRef.current?.focus([place.latitude, place.longitude], 14);
    }
  };

  const selectMarker = (id: string) => {
    const found = pagePlaces.find((place) => String(place.placeId) === id);

    if (!found) return;

    focusPlace(found);

    document.getElementById(`suggestion-${id}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  };

  // ==========================================
  // THÊM / XÓA ĐỊA ĐIỂM KHỎI GIỎ
  // ==========================================

  const togglePlace = async (place: Pick<TripPlace, 'placeId'>) => {
    if (!validPlanId || pendingPlaceIds.current.has(place.placeId)) {
      return;
    }

    const wasSelected = selectedIds.has(place.placeId);

    pendingPlaceIds.current.add(place.placeId);
    setBusyPlaceIds(new Set(pendingPlaceIds.current));
    setActionError(null);

    try {
      if (wasSelected) {
        await tripFlowApi.removePlace(planId, place.placeId);
      } else {
        await tripFlowApi.addPlace(planId, place.placeId);
      }

      // Chỉ cập nhật giao diện sau khi Backend thành công.
      selectionVersion.current += 1;
      selectionChanges.current.set(place.placeId, {
        selected: !wasSelected,
        version: selectionVersion.current,
      });
      setSelectedIds((current) => {
        const next = new Set(current);

        if (wasSelected) {
          next.delete(place.placeId);
        } else {
          next.add(place.placeId);
        }

        return next;
      });
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      pendingPlaceIds.current.delete(place.placeId);
      setBusyPlaceIds(new Set(pendingPlaceIds.current));
    }
  };

  const selectedUrl = `${CLIENT_ROUTES.TRIP_PLAN_SELECTED}?planId=${planId}`;

  return (
    <div className="pb-24 md:pb-4">
      {/* THANH TIÊU ĐỀ */}
      <PageBar
        title="Địa điểm dành cho chuyến đi"
        subtitle={
          plan
            ? `${plan.recommendationOptions && plan.recommendationOptions.provinceCodes.length > 1
                ? `${plan.recommendationOptions.provinceCodes.length} tỉnh/thành` : plan.destination} • ${tripDays(plan)} ngày • ${plan.groupSize} người`
            : undefined
        }
        backTo={CLIENT_ROUTES.TRIPS}
        actions={
          <Link
            to={validPlanId ? selectedUrl : CLIENT_ROUTES.TRIP_PLAN}
            aria-disabled={basketUpdating || undefined}
            onClick={(event) => { if (pendingPlaceIds.current.size) event.preventDefault(); }}
            className={`flex items-center gap-1 rounded-full bg-white px-3 py-2 text-[12px] font-bold text-[#0E7490] transition-all duration-200 ${
              basketPop ? 'scale-110 ring-2 ring-[#67E8F9] shadow-md' : 'scale-100'
            }`}
          >
            <Icon name="shopping_basket" className="text-[18px]" />
            <span className="hidden sm:inline">Đã chọn</span>({selectedIds.size})
          </Link>
        }
      />

      {/* THANH TIẾN TRÌNH */}
      <div className="mb-3 flex gap-1.5">
        {Array.from({ length: FLOW_STEPS }, (_, index) => (
          <span
            key={index}
            className={`h-[5px] flex-1 rounded-full ${
              index < CURRENT_FLOW_STEP ? 'bg-[#0E7490]' : 'bg-[#E3E8EF]'
            }`}
          />
        ))}
      </div>

      {/* TRẠNG THÁI ĐANG TẢI */}
      {loading && (
        <div role="status" className="rounded-2xl bg-white p-8 text-center text-sm text-[#0891B2]">
          Đang tải kế hoạch và các địa điểm ...
        </div>
      )}

      {/* THÔNG BÁO LỖI */}
      {!loading && error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-100 bg-red-50 p-5 text-sm text-red-700"
        >
          <p>{error}</p>

          <div className="mt-4 flex gap-3">
            {validPlanId && (
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                className="rounded-full bg-white px-4 py-2 font-bold text-[#0E7490]"
              >
                Thử lại
              </button>
            )}

            <Link
              to={CLIENT_ROUTES.TRIP_PLAN}
              className="rounded-full bg-white px-4 py-2 font-bold text-[#0E7490]"
            >
              Tạo kế hoạch
            </Link>
          </div>
        </div>
      )}

      {!loading && !error && plan && (
        <>
          {/* THÔNG TIN NGUỒN ĐỊA ĐIỂM */}
          <div className="mb-3 rounded-2xl border border-[#DCECEE] bg-[#F4FBFB] p-3">
            <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#13364A]">
              <Icon name="travel_explore" className="text-[18px] text-[#0E7490]" />
              Địa điểm gợi ý cho chuyến đi
            </p>

            <p className="mt-1 text-[11px] leading-5 text-[#72818C]">
              {aiSummary?.degraded
                ? 'SmartTravel tạm thời không khả dụng; hệ thống dùng loại hình và ngân sách để xếp hạng.'
                : 'Địa điểm được xếp hạng theo mức độ phù hợp với chuyến đi.'}{' '}
              Bạn có thể thêm hoặc bỏ địa điểm.
              {aiSummary && (
                <span className="mt-1 block font-semibold">
                  Cần khoảng {aiSummary.needed} điểm · Có {aiSummary.available} ứng viên ·
                  SmartTravel gợi ý {aiSummary.items.length} địa điểm
                </span>
              )}
            </p>
          </div>

          {aiSummary && aiSummary.warnings.length > 0 && (
            <div
              role="status"
              className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-800"
            >
              {aiSummary.warnings.map((warning, index) => (
                <p key={index}>{warning.replace(/^Dịch vụ AI tạm thời không khả dụng\. /, '')}</p>
              ))}
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-red-100 bg-red-50 p-3 text-[12px] text-red-700"
            >
              {actionError}
            </div>
          )}

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(210px,1fr)_minmax(0,3fr)]">
            <aside className="min-w-0 xl:sticky xl:top-24">
              <div className="relative isolate overflow-hidden rounded-2xl bg-[#DFEDEF]">
                <TravelMap
                  ref={mapRef}
                  className="h-[220px] xl:h-[400px]"
                  points={mapPoints}
                  activeId={currentActive}
                  onSelect={selectMarker}
                />
                <span className="pointer-events-none absolute left-3 top-3 z-[400] rounded-full bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0E7490] shadow">
                  {mapPoints.length} điểm trên bản đồ
                </span>
              </div>

              {topFavoritePlace && (
                  <section className="mt-3 rounded-[20px] border border-[#FECDD3] bg-[#FFF1F2] p-3">
                    <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#881337]">
                      <Icon name="favorite" filled className="text-[18px] text-[#E11D48]" />
                      Yêu thích ở điểm đến
                      <span className="ml-auto rounded-full bg-[#E11D48] px-2 py-0.5 text-[10px] font-bold text-white">
                        {favoritePlaces.length}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] leading-4 text-[#9F1239]">
                      Địa điểm bạn đã thả tim trong chuyến đi, kèm % phù hợp.
                    </p>

                    <div className="mt-3">
                      <FavoriteCompactCard
                        key={`fav-${topFavoritePlace.placeId}`}
                        place={topFavoritePlace}
                        planId={planId}
                        selected={selectedIds.has(topFavoritePlace.placeId)}
                        busy={busyPlaceIds.has(topFavoritePlace.placeId)}
                        onHover={() => focusPlace(topFavoritePlace)}
                        onNavigateDetail={() => saveScrollPosition(planId)}
                        onToggle={() => {
                          void togglePlace(topFavoritePlace);
                        }}
                      />
                    </div>

                    {favoritePlaces.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          setTab('favorites');
                          setActiveId(null);
                          listRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start',
                          });
                        }}
                        className="mt-2.5 flex h-9 w-full items-center justify-center gap-1 rounded-xl border border-[#FDA4AF] bg-white text-[11.5px] font-extrabold text-[#BE123C] transition-colors hover:bg-[#FFE4E6]"
                      >
                        Xem tất cả ({favoritePlaces.length})
                        <Icon name="arrow_forward" className="text-[15px]" />
                      </button>
                    )}
                  </section>
                )}

              {partners.length > 0 && (
                <details open className="group mt-3 overflow-hidden rounded-2xl border border-[#C7DEE8] bg-[#F2F9FC] shadow-sm">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[13px] font-extrabold text-[#13364A] [&::-webkit-details-marker]:hidden">
                    <Icon name="verified" filled className="shrink-0 text-[19px] text-[#1F5FBF]" />
                    <span className="min-w-0 flex-1">Đối tác đã xác minh</span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs text-[#1F5FBF]">{partners.length}</span>
                    <Icon name="expand_more" className="shrink-0 text-[18px] text-[#506581] transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="grid max-h-96 gap-3 overflow-y-auto border-t border-[#DCE7F7] p-2.5">
                    {partners.map((partner) => (
                      <PartnerCard
                        key={partner.placeId}
                        place={partner}
                        planId={planId}
                        selected={selectedIds.has(partner.placeId)}
                        busy={busyPlaceIds.has(partner.placeId)}
                        onNavigateDetail={() => saveScrollPosition(planId)}
                        onToggle={() => void togglePlace(partner)}
                      />
                    ))}
                  </div>
                </details>
              )}
            </aside>

            <div ref={listRef} className="min-w-0 scroll-mt-24">
              <nav className="mb-3 flex flex-wrap items-center gap-2" aria-label="Danh sách gợi ý">
                <button type="button" aria-pressed={tab !== 'favorites'} onClick={() => setTab('all')}
                  className={`rounded-full px-3 py-2 text-xs font-bold ${tab !== 'favorites' ? 'bg-[#0E7490] text-white' : 'bg-white text-[#0E7490]'}`}>
                  Tất cả địa điểm
                </button>
                {(favoritePlaces.length > 0 || tab === 'favorites') && (
                  <button type="button" aria-pressed={tab === 'favorites'} onClick={() => setTab('favorites')}
                    className={`rounded-full px-3 py-2 text-xs font-bold ${tab === 'favorites' ? 'bg-[#BE123C] text-white' : 'bg-[#FFF1F2] text-[#BE123C]'}`}>
                    Yêu thích ({favoritePlaces.length})
                  </button>
                )}
                {hasMultipleProvinces && (
                  <label className="ml-auto flex flex-wrap items-center gap-2 text-xs font-bold text-[#506581]">
                    Tỉnh/thành
                    <select
                      value={activeProvinceCode ?? ''}
                      onChange={(event) => updateProvince(event.target.value)}
                      disabled={tripProvinces.length === 0}
                      className="h-9 max-w-full rounded-xl border border-[#C7DEE8] bg-white px-2.5 text-xs text-[#13364A] disabled:opacity-60"
                    >
                      <option value="">{provinceFilterError ? 'Không tải được tỉnh/thành' : 'Tất cả tỉnh/thành'}</option>
                      {tripProvinces.map((province) => (
                        <option key={province.code} value={province.code}>{province.name}</option>
                      ))}
                    </select>
                  </label>
                )}
              </nav>
              <div className="grid min-w-0 items-start gap-3 md:grid-cols-3">
              {pageGroups.map((group) => (
                <section key={group.id} className="min-w-0 rounded-2xl border border-[#E3E7F0] bg-[#F7FAFC] p-2.5">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h3 className="min-w-0 text-sm font-extrabold text-[#13364A]">{group.title}</h3>
                    <span className="rounded-full bg-white px-2 py-1 text-[11px] font-bold text-[#617580]">
                      {group.count}
                    </span>
                  </div>
                  <select
                    aria-label={`Lọc ${group.title.toLowerCase()}`}
                    value={group.category}
                    className="mb-2.5 h-9 w-full rounded-lg border border-[#DDE6EB] bg-white px-2 text-xs text-[#13364A]"
                    onChange={(event) => {
                      const category = event.target.value;
                      updateColumn(group.id, category, 1);
                    }}
                  >
                    <option value="all">Tất cả loại hình</option>
                    {Array.from(group.categories, ([code, label]) => (
                      <option key={code} value={code}>{label}</option>
                    ))}
                  </select>
                  {group.items.length === 0 ? (
                    <p className="rounded-xl bg-white p-3 text-xs text-[#617580]">Chưa có kết quả phù hợp.</p>
                  ) : (
                    <div className="grid gap-2.5">
                      {group.items.map((place, index) => (
                        <PlaceCard
                          key={place.placeId}
                          place={place}
                          index={place.aiRank !== undefined ? place.aiRank - 1 : (group.page - 1) * PAGE_SIZE + index}
                          planId={planId}
                          selected={selectedIds.has(place.placeId)}
                          active={String(place.placeId) === currentActive}
                          busy={busyPlaceIds.has(place.placeId)}
                          favorite={favoriteIds.has(place.placeId)}
                          tone={tab === 'favorites' ? 'rose' : 'teal'}
                          onHover={() => focusPlace(place)}
                          onNavigateDetail={() => saveScrollPosition(planId)}
                          onToggle={() => void togglePlace(place)}
                        />
                      ))}
                    </div>
                  )}
                  {group.totalPages > 1 && (
                    <nav aria-label={`Phân trang ${group.title.toLowerCase()}`}
                      className="mt-2.5 flex items-center justify-between gap-1 rounded-lg bg-white p-1 text-xs text-[#506581]">
                      <button type="button" aria-label={`Trang trước: ${group.title}`}
                        disabled={group.page <= 1}
                        className="rounded-md px-2 py-1.5 font-bold text-[#0E7490] hover:bg-[#E1F9FB] disabled:opacity-40"
                        onClick={() => updateColumn(group.id, group.category, group.page - 1)}>‹</button>
                      <span>Trang {group.page}/{group.totalPages}</span>
                      <button type="button" aria-label={`Trang sau: ${group.title}`}
                        disabled={group.page >= group.totalPages}
                        className="rounded-md px-2 py-1.5 font-bold text-[#0E7490] hover:bg-[#E1F9FB] disabled:opacity-40"
                        onClick={() => updateColumn(group.id, group.category, group.page + 1)}>›</button>
                    </nav>
                  )}
                </section>
              ))}
            </div>
            </div>
          </div>

          {/* NÚT ĐẾN GIỎ ĐỊA ĐIỂM */}
          <div className="fixed inset-x-0 bottom-[62px] z-20 border-t border-[#EEF1F5] bg-white px-4 pb-2.5 pt-2.5 md:static md:mt-4 md:flex md:justify-end md:rounded-[20px] md:border-0">
            <button
              type="button"
              onClick={() => navigate(selectedUrl)}
              disabled={selectedIds.size === 0 || basketUpdating}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0E7490] px-8 text-[14px] font-bold text-white hover:bg-client-primary disabled:bg-[#E3E8EF] disabled:text-[#72818C] md:w-auto md:min-w-[320px]"
            >
              <Icon name="shopping_basket" className="text-[19px]" />

              {selectedIds.size > 0
                ? `Xem ${selectedIds.size} địa điểm đã chọn`
                : 'Chọn địa điểm để tiếp tục'}

              <Icon name="arrow_forward" className="text-[18px]" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
