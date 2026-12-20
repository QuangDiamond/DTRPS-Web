import { type ReactNode, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '@/shared/components';
import { errorMessage } from '@/client/api/http';
import { referenceApi } from '@/client/api/referenceApi';
import { tripFlowApi, type DiningStyle, type TravelPace, type TripRecommendationOptions, type TripTransport } from '@/client/api/tripFlowApi';
import DiningStylePicker from '@/client/traveller/components/DiningStylePicker';
import type { CategoryGroup, ReferenceItem, TravelPreferences } from '@/client/api/types';
import { userApi } from '@/client/api/userApi';
import { CLIENT_ROUTES } from '@/client/routePaths';
import { typesToInterests } from '@/client/traveller/data/planTrip';
import { useFormOptions, usePreferenceQuestions } from '@/client/traveller/useFormOptions';
import { useTraveller } from '@/client/traveller/travellerContext';
import PageBar from '@/client/ui/PageBar';

const MAX_BUDGET = 1_000_000_000;
const moneyFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

/** Nháp của form, lưu tạm trong tab để không mất khi sang trang Sở thích rồi quay lại. */
const DRAFT_KEY = 'planTripDraft';

interface PlanTripDraft {
  tripNameInput: string;
  provinceCodes: string[];
  transports: TripTransport[];
  diningOverride: DiningStyle[] | null;
  lodgingCodes: string[];
  priority: TripRecommendationOptions['priority'];
  startDate: string;
  days: number;
  memberInput: string;
  budgetInput: string;
  pace: string;
}

function readDraft(): Partial<PlanTripDraft> | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<PlanTripDraft>) : null;
  } catch {
    return null;
  }
}

function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // bỏ qua (private mode / storage bị chặn)
  }
}

const pad = (value: number) => String(value).padStart(2, '0');
const toInputDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const formatDate = (date: Date) =>
  `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
const addDays = (date: Date, days: number) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};
const formatMoney = (value: number) => `${moneyFormatter.format(value)} ₫`;

function initialCategories(
  groups: CategoryGroup[],
  preferences: TravelPreferences | null,
): string[] {
  if (!preferences) return [];

  // Sở thích (UC-006) đã lưu thẳng mã loại hình địa điểm — dùng trực tiếp, không cần suy ra.
  const validTypes = new Set(
    groups.flatMap((group) => group.subtypes.map((subtype) => subtype.code)),
  );
  return [
    ...new Set(
      preferences.interests.filter((code) => validTypes.has(code)),
    ),
  ];
}

function SectionCard({
                       icon,
                       title,
                       subtitle,
                       right,
                       children,
                       className,
                     }: {
  icon: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-[#DDECEF] bg-white p-4 shadow-sm ${className ?? ''}`}
    >
      <div className="mb-3 flex items-center">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E1F9FB] text-[#0E7490]">
          <Icon name={icon} className="text-[19px]" />
        </span>
        <div className="ml-2.5 min-w-0 flex-1">
          <h2 className="text-[14px] font-extrabold text-[#13364A]">{title}</h2>
          {subtitle && <p className="text-[11px] text-[#72818C]">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function StepperButton({
                         icon,
                         label,
                         onClick,
                         disabled,
                         filled,
                       }: {
  icon: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  filled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-40 ${
        filled ? 'bg-[#0E7490] text-white' : 'bg-[#EBEDFF] text-[#0E7490]'
      }`}
    >
      <Icon name={icon} className="text-[18px]" />
    </button>
  );
}

/** Tạo Travel Plan từ dữ liệu thật. AI chỉ đề xuất, Backend xếp lịch sau khi chọn địa điểm. */
export default function PlanTripPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { startPlan } = useTraveller();

  // Tạo chuyến đi từ các địa điểm Yêu thích đã chọn (FavoritesPage) — thêm thẳng vào sau khi tạo,
  // bỏ qua bước gợi ý AI vì khách đã tự chọn địa điểm rồi.
  const favoritePlaceIds: number[] = Array.isArray(
    (location.state as { favoritePlaceIds?: unknown } | null)?.favoritePlaceIds,
  )
    ? (location.state as { favoritePlaceIds: number[] }).favoritePlaceIds
    : [];

  // Tỉnh/thành của các địa điểm yêu thích đã chọn — điền sẵn vào Điểm đến, vẫn chọn thêm được.
  const favoriteProvinceCodes: string[] = Array.isArray(
    (location.state as { favoriteProvinceCodes?: unknown } | null)?.favoriteProvinceCodes,
  )
    ? (location.state as { favoriteProvinceCodes: string[] }).favoriteProvinceCodes
    : [];

  const [draft] = useState(() => readDraft());

  const [tripNameInput, setTripNameInput] = useState(() => draft?.tripNameInput ?? '');
  const [provinces, setProvinces] = useState<ReferenceItem[]>([]);
  const [provincesFailed, setProvincesFailed] = useState(false);
  const [provinceCodes, setProvinceCodes] = useState<string[]>(
    () => draft?.provinceCodes ?? favoriteProvinceCodes,
  );
  const [transports, setTransports] = useState<TripTransport[]>(() => draft?.transports ?? ['car']);
  const [diningOverride, setDiningOverride] = useState<DiningStyle[] | null>(
    () => draft?.diningOverride ?? null,
  );
  const [savedNeeds, setSavedNeeds] = useState<string[]>([]);
  const diningCatalog = useFormOptions("DINING_STYLE");
  const needsCatalog = useFormOptions("SPECIAL_NEED");
  const diningDefaults = needsCatalog.options.flatMap((option) => {
    const code = option.recommendationConfig?.defaultDiningStyle;
    return code && savedNeeds.includes(option.code) && diningCatalog.options.some((item) => item.code === code) ? [code] : [];
  });
  const diningStyles = diningOverride ?? [...new Set(diningDefaults)];
  const [lodgingCodes, setLodgingCodes] = useState<string[]>(() => draft?.lodgingCodes ?? []);
  const [priority, setPriority] = useState<TripRecommendationOptions['priority']>(
    () => draft?.priority ?? 'DEFAULT',
  );
  const [startDate, setStartDate] = useState(() => {
    if (draft?.startDate) {
      const [year, month, day] = draft.startDate.split('-').map(Number);
      return new Date(year, month - 1, day);
    }
    return addDays(new Date(), 7);
  });
  const [days, setDays] = useState(() => draft?.days ?? 4);
  const [memberInput, setMemberInput] = useState(() => draft?.memberInput ?? '2');
  const members = Number(memberInput);

  // Ngân sách TỔNG CHO CHUYẾN ĐI, không tự nhân theo số người.
  const [budgetInput, setBudgetInput] = useState(() => draft?.budgetInput ?? '');
  const budget = Number(budgetInput);

  const [typeGroups, setTypeGroups] = useState<CategoryGroup[]>([]);
  const [savedCategoryCodes, setSavedCategoryCodes] = useState<string[]>([]);
  // Đã thiết lập ở Sở thích du lịch (UC-006) — không hỏi lại ở đây.
  const [savedExperiencePreferences, setSavedExperiencePreferences] = useState<string[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesFailed, setCategoriesFailed] = useState(false);
  const [pace, setPace] = useState<string>(() => draft?.pace ?? 'BALANCED');
  const paceCatalogue = useFormOptions('PACE');
  const transportCatalogue = useFormOptions('TRANSPORT');
  const { options: paceOptions } = paceCatalogue;
  const { options: transportOptions } = transportCatalogue;
  const { questions: experienceQuestions, loading: questionsLoading, failed: questionsFailed, reload: reloadQuestions } = usePreferenceQuestions();

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Lưu nháp mỗi khi khách đổi gì đó, để không mất khi đi thiết lập Sở thích rồi quay lại.
  useEffect(() => {
    const data: PlanTripDraft = {
      tripNameInput,
      provinceCodes,
      transports,
      diningOverride,
      lodgingCodes,
      priority,
      startDate: toInputDate(startDate),
      days,
      memberInput,
      budgetInput,
      pace,
    };
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {
      // bỏ qua (private mode / storage bị chặn)
    }
  }, [
    tripNameInput,
    provinceCodes,
    transports,
    diningOverride,
    lodgingCodes,
    priority,
    startDate,
    days,
    memberInput,
    budgetInput,
    pace,
  ]);

  useEffect(() => {
    let active = true;
    referenceApi
      .provinces()
      .then((items) => {
        if (active) setProvinces(items);
      })
      .catch(() => {
        if (active) setProvincesFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      referenceApi.categories(),
      userApi.preferences(),
    ]).then(
      ([groupsResult, preferencesResult]) => {
        if (!active) return;

        setCategoriesLoading(false);
        if (groupsResult.status === 'rejected') {
          setCategoriesFailed(true);
          return;
        }

        const groups = groupsResult.value;
        setTypeGroups(groups);

        if (preferencesResult.status !== 'fulfilled') return;
        const preferences = preferencesResult.value;
        setSavedCategoryCodes(initialCategories(groups, preferences));
        setSavedExperiencePreferences(preferences.experiencePreferences);
        setSavedNeeds(preferences.specialNeeds);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const destinations = provinceCodes.flatMap((code) => provinces.filter((item) => item.code === code));
  const destinationName = destinations.map((item) => item.name).join(', ');
  const lodgingTypes = typeGroups.find((group) => group.code === 'lodging')?.subtypes ?? [];
  const endDate = addDays(startDate, days - 1);
  const minDate = toInputDate(new Date());
  const experienceSet = new Set(savedExperiencePreferences);
  const selectedExperienceOptions = experienceQuestions
    .flatMap((question) => [...question.options])
    .filter((option) => experienceSet.has(option.code));

  const setBudgetValue = (value: string) => {
    setBudgetInput(value.replace(/\D/g, ''));
    setError(null);
  };

  const submit = async () => {
    if (submitting) return;
    setError(null);

    if (!tripNameInput.trim()) {
      setError('Hãy đặt tên cho chuyến đi.');
      return;
    }
    if (destinations.length === 0) {
      setError('Hãy chọn điểm đến.');
      return;
    }
    if (toInputDate(startDate) < minDate) {
      setError('Ngày bắt đầu không thể ở trong quá khứ.');
      return;
    }
    if (!Number.isInteger(members) || members < 1 || members > 20) {
      setError('Số người phải từ 1 đến 20.');
      return;
    }
    if (diningCatalog.loading || diningCatalog.failed || needsCatalog.loading || needsCatalog.failed) {
      if (needsCatalog.failed) needsCatalog.reload();
      if (diningCatalog.failed) diningCatalog.reload();
      return setError('Danh mục sở thích chưa tải xong. Hãy thử lại.');
    }
    if (questionsLoading || questionsFailed) {
      if (questionsFailed) reloadQuestions();
      return setError('Chưa tải được câu hỏi cá nhân hóa. Hãy thử lại.');
    }
    if (diningStyles.some((code) => !diningCatalog.options.some((option) => option.code === code))) {
      return setError('Hãy bỏ hoặc chọn lại phong cách ăn uống đã ngừng sử dụng.');
    }
    if (!paceOptions.some((option) => option.code === pace)) {
      return setError('Hãy chọn nhịp độ đang hoạt động.');
    }
    if (transports.some((code) => !transportOptions.some((option) => option.code === code))) {
      return setError('Hãy bỏ hoặc chọn lại phương tiện đã ngừng sử dụng.');
    }
    if (transports.length === 0) {
      setError('Hãy chọn ít nhất một phương tiện.');
      return;
    }
    if (budget <= 0 || budget > MAX_BUDGET) {
      setError('Ngân sách phải lớn hơn 0 và không vượt quá 1 tỷ đồng.');
      return;
    }
    if (categoriesLoading || categoriesFailed || typeGroups.length === 0) {
      setError('Không tải được danh mục trải nghiệm.');
      return;
    }

    const compatibleCodes = new Set(savedCategoryCodes);
    const categoryCodes = [...new Set(typeGroups.flatMap((group) =>
      group.subtypes.filter((subtype) => compatibleCodes.has(subtype.code)).map((subtype) => subtype.code),
    ))].slice(0, 50);
    const categorySet = new Set(categoryCodes);

    setSubmitting(true);
    try {
      const saved = await tripFlowApi.createPlan({
        title: tripNameInput.trim().slice(0, 255),
        destination: destinations[0].name,
        recommendationOptions: { provinceCodes, transports, diningStyles, lodgingCodes, priority },
        startDate: toInputDate(startDate),
        endDate: toInputDate(endDate),
        budget, // Tổng ngân sách chính xác người dùng đã nhập.
        currency: 'VND',
        groupSize: members,
        description: null,
        categoryCodes,
        experiencePreferences: selectedExperienceOptions.map((option) => option.code),
        travelPace: pace as TravelPace,
      });

      clearDraft();

      // Giữ tương thích với state cũ ở các màn khác.
      const groupCodes = typeGroups
        .filter((group) => group.subtypes.some((subtype) => categorySet.has(subtype.code)))
        .map((group) => group.code);
      const interests = typesToInterests(typeGroups, groupCodes, categoryCodes);
      startPlan({
        destinationId: provinceCodes[0],
        destinationName,
        days,
        members,
        interests,
      });

      if (favoritePlaceIds.length > 0) {
        // Khách đã tự chọn địa điểm từ Yêu thích — thêm thẳng vào, bỏ qua bước gợi ý AI.
        const results = await Promise.allSettled(
          favoritePlaceIds.map((placeId) => tripFlowApi.addPlace(saved.planId, placeId)),
        );
        const failed = results.filter((item) => item.status === 'rejected').length;

        navigate(`${CLIENT_ROUTES.TRIP_PLAN_SELECTED}?planId=${saved.planId}`, {
          state: {
            notice:
              failed === 0
                ? `Đã tạo chuyến đi và thêm ${favoritePlaceIds.length} địa điểm yêu thích.`
                : `Đã tạo chuyến đi, thêm được ${favoritePlaceIds.length - failed}/${favoritePlaceIds.length} địa điểm yêu thích (phần còn lại khác tỉnh/thành).`,
          },
        });
        return;
      }

      navigate(`${CLIENT_ROUTES.TRIP_GENERATING}?planId=${saved.planId}`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl pb-36 md:pb-6">
      <PageBar title="Lập kế hoạch chuyến đi" backTo={CLIENT_ROUTES.TRIPS} />

      {favoritePlaceIds.length > 0 && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#E1F9FB] px-4 py-3 text-[12px] font-semibold text-[#0E7490]">
          <Icon name="favorite" filled className="text-[16px] text-[#E5484D]" />
          Đang tạo chuyến đi từ {favoritePlaceIds.length} địa điểm yêu thích đã chọn — địa điểm sẽ
          được thêm sẵn sau khi tạo, điểm đến đã điền sẵn theo tỉnh/thành của các địa điểm đó (vẫn
          chọn thêm được).
        </div>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {/* TÊN CHUYẾN ĐI */}
        <SectionCard icon="edit" title="Đặt tên chuyến đi" className="md:col-span-2">
          <input
            type="text"
            required
            value={tripNameInput}
            onChange={(event) => setTripNameInput(event.target.value)}
            maxLength={255}
            aria-label="Tên chuyến đi"
            aria-required="true"
            className="h-12 w-full rounded-2xl border border-[#E3E7F0] bg-[#F8F8FF] px-3 text-sm font-bold text-[#13364A]"
          />
        </SectionCard>

        {/* ĐIỂM ĐẾN */}
        <SectionCard
          icon="location_on"
          title="Điểm đến"
          subtitle="Có thể chọn nhiều tỉnh/thành"
        >
          <select
            value=""
            onChange={(event) => setProvinceCodes([...provinceCodes, event.target.value])}
            aria-label="Thêm tỉnh/thành"
            className="h-12 w-full rounded-2xl border border-[#E3E7F0] bg-[#F8F8FF] px-3 text-sm font-bold text-[#13364A]"
          >
            <option value="" disabled>
              {provincesFailed ? 'Không tải được tỉnh/thành' : 'Thêm tỉnh/thành'}
            </option>
            {provinces.filter((item) => !provinceCodes.includes(item.code)).map((item) => (
              <option key={item.code} value={item.code}>{item.name}</option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2 empty:hidden [&:not(:empty)]:mt-2">
            {destinations.map((item) => (
              <button key={item.code} type="button" aria-label={`Bỏ ${item.name}`}
                className="rounded-full bg-[#E1F9FB] px-3 py-1.5 text-xs font-bold text-[#0E7490]"
                onClick={() => setProvinceCodes(provinceCodes.filter((code) => code !== item.code))}>
                {item.name} ×
              </button>
            ))}
          </div>
        </SectionCard>

        {/* THỜI GIAN */}
        <SectionCard
          icon="calendar_month"
          title="Thời gian chuyến đi"
          subtitle="Chọn ngày bắt đầu và số ngày"
        >
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <label htmlFor="trip-start" className="min-w-0 text-xs font-semibold text-[#506581]">
              Ngày đi
              <input
                id="trip-start"
                type="date"
                min={minDate}
                value={toInputDate(startDate)}
                onChange={(event) => {
                  if (!event.target.value) return;
                  const [year, month, day] = event.target.value.split('-').map(Number);
                  setStartDate(new Date(year, month - 1, day));
                }}
                className="mt-1 block h-11 w-full min-w-0 rounded-xl border border-[#E3E7F0] bg-[#F8F8FF] px-2 text-sm font-bold text-[#13364A]"
              />
            </label>
            <div>
              <span className="text-xs font-semibold text-[#506581]">Số ngày</span>
              <div className="mt-1 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#F8F8FF] px-1.5">
                <StepperButton icon="remove" label="Bớt một ngày" disabled={days <= 1}
                  onClick={() => setDays(days - 1)} />
                <span className="w-5 text-center text-sm font-bold text-[#13364A]">{days}</span>
                <StepperButton icon="add" label="Thêm một ngày" disabled={days >= 14}
                  onClick={() => setDays(days + 1)} />
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs font-semibold text-[#0E7490]">
            {days} ngày · {days - 1} đêm · Về ngày {formatDate(endDate)}
          </p>
        </SectionCard>

        {/* BẠN ĐỒNG HÀNH */}
        <SectionCard icon="groups" title="Bạn đồng hành" subtitle="Tổng số người, tính cả bạn">
          <input type="number" min={1} max={20} step={1} aria-label="Số người"
            value={memberInput} onChange={(event) => setMemberInput(event.target.value)}
            className="h-12 w-full rounded-2xl border border-[#E3E7F0] bg-[#F8F8FF] px-3 text-sm font-bold" />
          <p className="mt-2 text-xs text-[#72818C]">Từ 1 đến 20 người.</p>
        </SectionCard>
        {/* NGÂN SÁCH */}
        <SectionCard
          icon="account_balance_wallet"
          title="Ngân sách dự kiến"
          subtitle="Tổng ngân sách cho cả chuyến đi"
        >
          <label htmlFor="trip-budget" className="mb-1.5 block text-[12px] font-semibold text-[#506581]">
            Nhập ngân sách (VND)
          </label>
          <div className="flex items-center gap-2 rounded-2xl border border-[#C8E2E5] bg-[#F7FCFC] px-3 py-2 focus-within:ring-2 focus-within:ring-[#0891B2]/20">
            <Icon name="payments" className="text-[21px] text-[#0891B2]" />
            <input
              id="trip-budget"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={budgetInput}
              onChange={(event) => setBudgetValue(event.target.value)}
              placeholder="Ví dụ: 10000000"
              aria-describedby="trip-budget-description"
              className="h-9 min-w-0 flex-1 bg-transparent text-[17px] font-extrabold text-[#13364A] outline-none"
            />
            <span className="text-[12px] font-bold text-[#0891B2]">VND</span>
          </div>
          <p id="trip-budget-description" className="mt-1.5 text-[12px] font-bold text-[#0891B2]">
            {formatMoney(budget)}
          </p>
          <p className="mt-2 text-[11px] leading-5 text-[#72818C]">
            Tổng ngân sách tính cho cả nhóm.
          </p>
        </SectionCard>

        <SectionCard icon="near_me" title="Phương tiện" subtitle="Có thể chọn nhiều phương tiện">
          {transportCatalogue.loading && <p role="status">Đang tải phương tiện…</p>}
          {transportCatalogue.failed && <button type="button" onClick={transportCatalogue.reload}>Thử tải lại phương tiện</button>}
          <div className="grid grid-cols-3 gap-2">
            {!transportCatalogue.loading && !transportCatalogue.failed && transports
              .filter((code) => !transportOptions.some((option) => option.code === code))
              .map((code) => <button key={code} type="button"
                onClick={() => setTransports((items) => items.filter((item) => item !== code))}>
                Bỏ {code} (đã ngừng sử dụng)
              </button>)}
            {transportOptions.map((item) => {
              const value = item.code as TripTransport;
              return (
                <button key={item.code} type="button" aria-pressed={transports.includes(value)}
                  onClick={() => setTransports((selected) => selected.includes(value)
                    ? selected.filter((entry) => entry !== value)
                    : [...selected, value])}
                  className={`flex min-h-12 flex-wrap items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-[#0891B2] ${
                    transports.includes(value) ? 'border-[#0891B2] bg-[#E1F9FB] text-[#0E7490]' : 'border-[#E3E7F0] bg-[#F8F8FF] text-[#506581] hover:border-[#0891B2]'
                  }`}>
                  {item.icon && <Icon name={item.icon} className="text-[19px]" />}
                  {item.label}
                </button>
              );
            })}
          </div>
        </SectionCard>
        <SectionCard icon="restaurant" title="Ăn uống" subtitle="Có thể chọn nhiều phong cách">
          <DiningStylePicker value={diningStyles} onChange={setDiningOverride} catalogue={diningCatalog} />
        </SectionCard>
        <SectionCard icon="place" title="Nghỉ ngơi" subtitle="Chọn loại lưu trú hoặc để trống để xem tất cả">
          <div className="flex flex-wrap gap-2">
            {lodgingTypes.map((item) => (
              <label key={item.code} className="flex items-center gap-2 rounded-xl border border-[#E3E7F0] px-3 py-2 text-sm">
                <input type="checkbox" checked={lodgingCodes.includes(item.code)}
                  onChange={(event) => setLodgingCodes(event.target.checked
                    ? [...lodgingCodes, item.code]
                    : lodgingCodes.filter((code) => code !== item.code))} />
                {item.name}
              </label>
            ))}
          </div>
        </SectionCard>
        <SectionCard icon="tune" title="Ưu tiên gợi ý" subtitle="Chọn tiêu chí dùng để xếp hạng địa điểm">
          <select aria-label="Ưu tiên gợi ý" value={priority}
            onChange={(event) => setPriority(event.target.value as TripRecommendationOptions['priority'])}
            className="h-12 w-full rounded-2xl border border-[#E3E7F0] bg-[#F8F8FF] px-3 text-sm">
            <option value="DEFAULT">Mặc định</option>
            <option value="PLACE">Ưu tiên độ phù hợp của địa điểm</option>
            <option value="BUDGET">Ưu tiên chi phí phù hợp ngân sách</option>
          </select>
        </SectionCard>
        <div className="min-w-0 md:col-span-2">
          <SectionCard
            icon="auto_awesome"
            title="Cá nhân hóa chuyến đi của bạn"
            subtitle="Dựa trên sở thích bạn đã thiết lập — dùng cho mọi chuyến đi mới."
            right={
              <Link
                to={CLIENT_ROUTES.PREFERENCES}
                className="ml-2 shrink-0 rounded-full bg-[#E1F9FB] px-2.5 py-1 text-[11px] font-bold text-[#0E7490]"
              >
                Chỉnh sửa
              </Link>
            }
          >
            {selectedExperienceOptions.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedExperienceOptions.map((option) => (
                  <span
                    key={option.code}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#C8E5E9] bg-[#F0F8F9] px-2.5 py-1.5 text-[11px] font-semibold text-[#0E7490]"
                  >
                    {option.emoji} {option.label}
                  </span>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F8F8FF] p-3.5">
                <p className="text-[12px] text-[#617580]">
                  Bạn chưa thiết lập sở thích cá nhân hóa. Thiết lập ngay để Smart Travel gợi ý đúng
                  gu của bạn hơn.
                </p>
                <Link
                  to={CLIENT_ROUTES.PREFERENCES}
                  className="shrink-0 rounded-full bg-[#0E7490] px-4 py-2 text-[12px] font-bold text-white"
                >
                  Thiết lập ngay
                </Link>
              </div>
            )}
            {(categoriesLoading || categoriesFailed || typeGroups.length === 0) && (
              <p role="status" className="mt-2 rounded-xl bg-[#F8F8FF] p-3 text-[12px] text-[#617580]">
                {categoriesLoading
                  ? 'Đang tải dữ liệu hỗ trợ...'
                  : 'Không tải được danh mục hỗ trợ. Vui lòng tải lại trang trước khi tạo kế hoạch.'}
              </p>
            )}
          </SectionCard>
        </div>

        {/* NHỊP ĐỘ CHUYẾN ĐI */}
        <div className="md:col-span-2">
          <SectionCard
            icon="speed"
            title="Nhịp độ chuyến đi"
            subtitle="Tần suất và mật độ hoạt động"
          >
            {paceCatalogue.loading && <p role="status">Đang tải nhịp độ…</p>}
            {paceCatalogue.failed && <button type="button" onClick={paceCatalogue.reload}>Thử tải lại nhịp độ</button>}
            <div role="radiogroup" aria-label="Nhịp độ chuyến đi" className="grid gap-2 sm:grid-cols-3">
              {paceOptions.map((item) => {
                const selected = item.code === pace;
                return (
                  <button
                    key={item.code}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setPace(item.code)}
                    className={`flex min-w-0 items-start rounded-xl p-2.5 text-left ${
                      selected
                        ? 'border-[1.5px] border-[#0891B2] bg-[#E1F9FB]'
                        : 'border border-[#E3E7F0] bg-[#F8F8FF]'
                    }`}
                  >
                  <span
                    className={`mr-2.5 mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      selected ? 'bg-[#0891B2] text-white' : 'border-[1.5px] border-[#C5CDD3]'
                    }`}
                  >
                    {selected && <Icon name="check" className="text-[14px]" />}
                  </span>
                    <span className="flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-x-2">
                      <span className="text-[13px] font-bold text-[#13364A]">
                        {item.label}
                      </span>
                      <span className="text-[10px] font-semibold text-[#0891B2]">
                        {item.recommendationConfig?.placesPerDay ? item.recommendationConfig.placesPerDay + ' điểm/ngày' : ''}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-[11px] text-[#72818C]">
                      {item.extra?.description ? String(item.extra.description) : ''}
                    </span>
                  </span>
                  </button>
                );
              })}
            </div>
          </SectionCard>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-[62px] z-20 border-t border-[#DDECEF] bg-white px-4 py-3 md:static md:mt-3 md:flex md:items-center md:justify-end md:gap-3 md:rounded-2xl md:border">
        {error && (
          <p role="alert" className="mb-2 text-center text-[12px] text-client-danger">
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={() => void submit()}
          disabled={submitting || categoriesLoading}
          className="flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0E7490] px-5 text-[14px] font-bold text-white hover:bg-client-primary disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
        >
          {submitting ? 'Đang lưu kế hoạch...' : 'Xem gợi ý chuyến đi'}
          <Icon
            name={submitting ? 'hourglass_empty' : 'arrow_forward'}
            className="text-[18px]"
          />
        </button>
      </div>
    </div>
  );
}

