import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { errorMessage } from '@/client/api/http';
import { mapsApi } from '@/client/api/mapsApi';
import { tripFlowApi, type TravelPlanResponse, type TripPlace } from '@/client/api/tripFlowApi';
import { CLIENT_ROUTES, editPlanPath, suggestionPath } from '@/client/routePaths';
import { readClientSettings, useClientSettings } from '@/client/traveller/clientSettings';
import { distanceBetween, formatMeters, type Coordinate } from '@/client/traveller/navigation/geo';
import { useFormOptions } from '@/client/traveller/useFormOptions';
import { ConfirmDialog, Dialog, NoticeToast } from '@/client/ui/Overlay';
import PageBar from '@/client/ui/PageBar';
import { routeNotice, useNotice } from '@/client/ui/useNotice';
import { Icon } from '@/shared/components';
import type { AddressSuggestion } from '@/shared/components/mapTypes';

type SelectionData = { plan: TravelPlanResponse; places: TripPlace[] };
type Origin = { point: Coordinate; label: string; gps: boolean };

const money = new Intl.NumberFormat('vi-VN');
const transport = { CAR: 'Ô tô', MOTORBIKE: 'Xe máy', BOTH: 'Ô tô / Xe máy' };
const primary = 'rounded-full bg-[#0E7490] px-4 py-3 text-sm font-bold text-white disabled:opacity-50';
const secondary = 'rounded-full bg-[#E3F9FB] px-4 py-3 text-sm font-bold text-[#0E7490] disabled:opacity-50';

function dayCount(plan: TravelPlanResponse) {
  function utc(date: string) {
    const value = Date.parse(`${date}T00:00:00Z`);
    return Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === date
      ? value
      : NaN;
  }
  const days = (utc(plan.endDate) - utc(plan.startDate)) / 86_400_000 + 1;
  return Number.isInteger(days) && days >= 1 && days <= 60 ? days : 0;
}

function coordinates(lat: number | null, lng: number | null): Coordinate | null {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lat, lng] : null;
}

async function loadSelection(id: number): Promise<SelectionData> {
  const [plan, selected] = await Promise.all([tripFlowApi.plan(id), tripFlowApi.selectedPlaces(id)]);
  if (plan.planId !== id || selected.planId !== id || !Array.isArray(selected.places)) {
    throw new Error('Không tải được đúng danh sách của kế hoạch. Hãy thử lại.');
  }
  const unique = new Map<number, TripPlace>();
  for (const p of selected.places) {
    if (!Number.isSafeInteger(p.placeId) || p.placeId < 1) {
      throw new Error('Danh sách có mã địa điểm không hợp lệ. Hãy tải lại.');
    }
    if (!unique.has(p.placeId)) unique.set(p.placeId, p);
  }
  return { plan, places: [...unique.values()] };
}

function changed(a: SelectionData, b: SelectionData) {
  return a.plan.updatedAt !== b.plan.updatedAt || a.plan.status !== b.plan.status ||
    a.plan.startDate !== b.plan.startDate || a.plan.endDate !== b.plan.endDate ||
    a.plan.travelPace !== b.plan.travelPace || a.places.length !== b.places.length ||
    a.places.some((p, i) => {
      const q = b.places[i];
      return p.placeId !== q.placeId || p.latitude !== q.latitude || p.longitude !== q.longitude;
    });
}

function cost(p: TripPlace, currency: string) {
  if (p.estimatedCost == null) return 'Chưa có giá tham khảo';
  return p.estimatedCost === 0 ? 'Miễn phí' : `${money.format(p.estimatedCost)} ${p.currency || currency}`;
}

function CostSummary({ places, currency }: { places: TripPlace[]; currency: string }) {
  const totals = new Map<string, number>();
  let missing = 0;
  for (const p of places) {
    if (p.estimatedCost == null) {
      missing++;
      continue;
    }
    const unit = p.currency || currency;
    totals.set(unit, (totals.get(unit) ?? 0) + p.estimatedCost);
  }

  return (
    <section className="mt-4 rounded-2xl bg-white p-4">
      <div className="flex flex-wrap justify-between gap-2 text-sm font-bold">
        <h2>Tổng giá tham khảo</h2>
        <span className="text-[#0E7490]">
          {Array.from(totals, ([unit, sum]) => `${money.format(sum)} ${unit}`).join(' + ') || 'Chưa có dữ liệu'}
        </span>
      </div>
      <p className="mt-1 text-xs leading-5 text-[#506581]">
        Chưa nhân theo số người và chưa gồm chi phí di chuyển.
        {missing > 0 && ` Có ${missing} địa điểm chưa có giá.`}
      </p>
    </section>
  );
}

// Khoảng cách tham khảo trên Web. Backend quyết định ngày và thứ tự từng điểm.
function summarize(places: TripPlace[]) {
  const known = places.flatMap((p) => {
    const point = coordinates(p.latitude, p.longitude);
    return point ? [{ point, name: p.name }] : [];
  });
  let farthest = 0;
  let pair = '';
  for (let i = 0; i < known.length; i++) {
    for (let j = i + 1; j < known.length; j++) {
      const meters = distanceBetween(known[i].point, known[j].point);
      if (meters > farthest) {
        farthest = meters;
        pair = `${known[i].name} và ${known[j].name}`;
      }
    }
  }
  return { known, missing: places.length - known.length, pair, farthest };
}

function currentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!readClientSettings().locationEnabled || !navigator.geolocation) {
      reject(new Error('Không thể dùng GPS. Bạn có thể tìm địa chỉ hoặc bỏ qua bước này.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, (error) => {
      reject(new Error(error.code === 1
        ? 'Bạn chưa cho phép truy cập vị trí. Hãy tìm địa chỉ hoặc bỏ qua bước này.'
        : 'Chưa lấy được vị trí. Hãy thử lại hoặc tìm địa chỉ.'));
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  });
}

function OriginDialog({ gps, onPick, onClose }: {
  gps: boolean;
  onPick: (value: Origin) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AddressSuggestion[]>([]);
  const [error, setError] = useState('');
  const [waiting, setWaiting] = useState('');
  const alive = useRef(false);
  const locked = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  async function lookUp(action: 'search' | 'gps' | AddressSuggestion) {
    if (locked.current) return;
    locked.current = true;
    setError('');
    setWaiting(action === 'gps' ? 'Đang lấy vị trí…' : 'Đang tìm địa chỉ…');
    try {
      if (action === 'search') {
        const list = await mapsApi.autocomplete(query.trim());
        if (!alive.current) return;
        setResults(list);
        if (!list.length) setError('Không tìm thấy địa chỉ. Hãy thêm tên quận hoặc tỉnh.');
        return;
      }
      const isGps = action === 'gps';
      const found = isGps ? (await currentPosition()).coords : await mapsApi.place(action.placeId);
      if (!alive.current || (isGps && !readClientSettings().locationEnabled)) return;
      const point = coordinates(found.latitude, found.longitude);
      if (!point) throw new Error('Tọa độ không hợp lệ. Hãy chọn địa chỉ khác.');
      const label = isGps ? 'Vị trí hiện tại' : action.description || action.title;
      onPick({ point, label, gps: isGps });
    } catch (e) {
      if (alive.current) setError(errorMessage(e));
    } finally {
      locked.current = false;
      if (alive.current) setWaiting('');
    }
  }

  return (
    <Dialog label="Điểm xuất phát ngày 1" onClose={onClose}>
      <div className="p-5 text-sm text-[#13364A]">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Điểm xuất phát ngày 1</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="p-2">
            <Icon name="close" className="text-xl" />
          </button>
        </div>
        <p className="mt-1 leading-5 text-[#506581]">
          Chọn nơi bạn sẽ khởi hành vào ngày đầu, chẳng hạn khách sạn hoặc nhà ga.
        </p>
        <form className="mt-4 flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (query.trim().length >= 2) void lookUp('search');
        }}>
          <input type="search" aria-label="Tìm địa chỉ xuất phát" placeholder="Tên khách sạn, địa chỉ…"
                 value={query} maxLength={200} disabled={!!waiting}
                 onChange={(e) => { setQuery(e.target.value); setResults([]); setError(''); }}
                 className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-base" />
          <button className={primary} disabled={!!waiting || query.trim().length < 2}>Tìm</button>
        </form>
        <ul className="mt-2 divide-y divide-slate-100">
          {results.map((r) => (
            <li key={r.placeId}>
              <button type="button" disabled={!!waiting} onClick={() => void lookUp(r)}
                      className="w-full rounded-lg p-3 text-left hover:bg-cyan-50">
                <span className="block font-bold">{r.title || r.description}</span>
                <span className="text-xs text-[#506581]">{r.subtitle}</span>
              </button>
            </li>
          ))}
        </ul>
        {waiting && <p role="status" className="py-2">{waiting}</p>}
        {error && <p role="alert" className="py-2 text-red-700">{error}</p>}
        {gps ? (
          <button type="button" disabled={!!waiting} onClick={() => void lookUp('gps')}
                  className={`${secondary} mt-2 w-full`}>
            Dùng vị trí hiện tại
          </button>
        ) : (
          <p className="mt-3">Định vị đang tắt trong <Link className="underline"
                                                           to={CLIENT_ROUTES.PROFILE_SETTINGS}>Cài đặt</Link>.</p>
        )}
        <button type="button" onClick={onClose} className="mt-2 w-full py-3 font-bold">Hủy</button>
      </div>
    </Dialog>
  );
}

export default function SelectedPlacesPage() {
  const [params] = useSearchParams();
  const raw = params.get('planId') ?? '';
  const id = /^\d+$/.test(raw) ? Number(raw) : 0;
  return <Selection key={id} id={id} />;
}

function Selection({ id }: { id: number }) {
  const { options: paceOptions } = useFormOptions('PACE');
  const navigate = useNavigate();
  const location = useLocation();
  const { locationEnabled } = useClientSettings();
  const valid = Number.isSafeInteger(id) && id > 0;
  const [notice, notify] = useNotice(routeNotice(location.state));
  const [data, setData] = useState<SelectionData | null>(null);
  const [error, setError] = useState(valid ? '' : 'Thiếu mã kế hoạch hợp lệ. Hãy tạo kế hoạch trước.');
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<number | 'generate' | null>(null);
  const [actionError, setActionError] = useState('');
  const [removing, setRemoving] = useState<TripPlace | null>(null);
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const mounted = useRef(false);
  const submitting = useRef(false);
  const summary = useMemo(() => summarize(data?.places ?? []), [data]);

  useEffect(() => {
    if (!valid) return;
    let active = true;
    mounted.current = true;
    loadSelection(id)
      .then((loaded) => { if (active) setData(loaded); })
      .catch((e) => { if (active) setError(errorMessage(e)); });
    return () => {
      active = false;
      mounted.current = false;
    };
  }, [id, valid, retry]);

  useEffect(() => {
    const scroll = () => setShowTop(window.scrollY > 360);
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    return () => window.removeEventListener('scroll', scroll);
  }, []);

  useEffect(() => {
    if (!locationEnabled) setOrigin((old) => old?.gps ? null : old);
  }, [locationEnabled]);

  useEffect(() => {
    if (actionError) window.scrollTo({ top: 0 });
  }, [actionError]);

  const plan = data?.plan;
  const places = data?.places ?? [];
  const days = plan ? dayCount(plan) : 0;
  const paceOption = paceOptions.find((option) => option.code === plan?.travelPace);
  const pace = {
    name: paceOption?.label ?? plan?.travelPace ?? 'Nhịp độ',
    perDay: paceOption?.recommendationConfig?.placesPerDay ?? 4,
  };
  const editable = plan?.status === 'DRAFT' || plan?.status === 'PLANNED';
  const busy = pending !== null;
  const generating = pending === 'generate';
  const suggestions = `${CLIENT_ROUTES.TRIP_SUGGESTIONS}?planId=${id}`;
  const nearest = origin && summary.known.length
    ? summary.known.reduce((best, p) => Math.min(best, distanceBetween(origin.point, p.point)), Infinity)
    : null;

  async function submit(action: number | 'generate') {
    if (!data || !editable || !places.length || submitting.current || choosing) return;
    if (action === 'generate' && !days) return;
    submitting.current = true;
    setPending(action);
    setActionError('');
    try {
      if (typeof action === 'number') {
        await tripFlowApi.removePlace(id, action);
        if (!mounted.current) return;
        const remaining = places.filter((p) => p.placeId !== action);
        setData({ ...data, places: remaining });
        if (!remaining.length) setOrigin(null);
        notify('Đã bỏ địa điểm khỏi danh sách.');
        return;
      }

      // Backend xếp lịch từ danh sách đã lưu. Kiểm tra thay đổi ở tab khác trước khi tạo.
      const latest = await loadSelection(id);
      if (!mounted.current) return;
      if (changed(data, latest)) {
        setData(latest);
        if (!latest.places.length) setOrigin(null);
        setActionError('Kế hoạch đã thay đổi. Hãy kiểm tra danh sách mới trước khi tạo lịch.');
        return;
      }
      if (origin?.gps && !readClientSettings().locationEnabled) {
        setOrigin(null);
        setActionError('Định vị đã tắt. Bạn có thể tạo lịch mà không gửi vị trí.');
        return;
      }
      const result = await tripFlowApi.generate(id, {
        title: latest.plan.title,
        notes: 'Lịch trình được tạo từ các địa điểm bạn đã chọn.',
        ...(origin ? { originLatitude: origin.point[0], originLongitude: origin.point[1] } : {}),
      });
      if (!mounted.current) return;
      if (result.planId !== id || !Number.isSafeInteger(result.itineraryId) || result.itineraryId < 1) {
        throw new Error('Không xác định được lịch vừa tạo. Hãy kiểm tra trong Chuyến đi của tôi.');
      }
      const warnings = (result.warnings ?? [])
        .filter((line) => typeof line === 'string')
        .map((line) => line.trim())
        .filter(Boolean);
      await navigate(`${CLIENT_ROUTES.ITINERARY}?planId=${id}`, {
        state: { planId: id, itineraryId: result.itineraryId, generationWarnings: [...new Set(warnings)] },
      });
    } catch (e) {
      if (mounted.current) setActionError(errorMessage(e));
    } finally {
      submitting.current = false;
      if (mounted.current) setPending(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl pb-36 text-[#13364A] md:pb-6">
      <NoticeToast message={notice} />
      <PageBar title="Kế hoạch của tôi" subtitle={plan?.destination}
               backTo={editable ? suggestions : CLIENT_ROUTES.TRIPS}
               actions={editable && !busy ? (
                 <Link to={suggestions} className="rounded-full bg-white px-3 py-2 text-xs font-bold text-[#0E7490]">
                   Thêm địa điểm
                 </Link>
               ) : undefined} />

      {!plan && !error && <p role="status" className="p-6 text-center">Đang tải các địa điểm đã chọn…</p>}
      {error && (
        <div role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">
          <p>{error}</p>
          <div className="mt-3 flex gap-4 font-bold text-[#0E7490]">
            {valid && <button onClick={() => { setError(''); setRetry((n) => n + 1); }}>Thử lại</button>}
            <Link to={CLIENT_ROUTES.TRIP_PLAN}>Tạo kế hoạch mới</Link>
          </div>
        </div>
      )}

      {actionError && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{actionError}</p>}
      {plan && (
        <>
          <section className="rounded-[22px] bg-[#E3F9FB] p-5 text-sm leading-5">
            <h2 className="break-words text-xl font-extrabold text-[#0E7490]">{plan.title}</h2>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-[#0E7490]">
              {[days ? `${days} ngày` : 'Kiểm tra ngày đi', `${plan.groupSize} người`, pace.name].map((label) => (
                <span key={label} className="rounded-full bg-white px-3 py-2">{label}</span>
              ))}
            </div>
            {!!places.length && (
              <p className="mt-3">
                Smart Travel ưu tiên xếp các điểm gần nhau vào cùng ngày, tùy giờ mở cửa và thời gian di chuyển.
                Nếu phải đi lại giữa hai khu vực xa nhau trong nhiều ngày, bạn sẽ thấy cảnh báo trong lịch.
              </p>
            )}
            {summary.pair && (
              <p className="mt-2 break-words text-[13px]">
                Trong các điểm có tọa độ, <strong>{summary.pair}</strong> cách nhau xa nhất,
                khoảng <strong>{formatMeters(summary.farthest)}</strong> đường chim bay.
              </p>
            )}
            {(!days || places.length > days * pace.perDay || summary.missing > 0) && (
              <div className="mt-3 space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">
                {!days ? (
                  <p>Chuyến đi cần từ 1 đến 60 ngày. {editable && (
                    <Link to={editPlanPath(id)} className="font-bold underline">Sửa ngày đi</Link>
                  )}</p>
                ) : places.length > days * pace.perDay && (
                  <p>Bạn chọn {places.length} điểm cho {days} ngày. Với nhịp độ này, gợi ý khoảng
                    {' '}{pace.perDay} điểm/ngày. Một số điểm có thể chưa xếp được giờ.</p>
                )}
                {summary.missing > 0 && (
                  <p>Có {summary.missing} điểm thiếu tọa độ. Thời gian di chuyển có thể chưa xác định.</p>
                )}
              </div>
            )}
          </section>

          {editable && places.length > 0 && (
            <section className="mt-3 rounded-2xl border border-[#DCECEE] bg-white p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold">Điểm xuất phát ngày 1</h2>
                <button disabled={busy} onClick={() => setChoosing(true)} className={secondary}>
                  {origin ? 'Đổi điểm' : 'Chọn điểm'}
                </button>
              </div>
              {origin ? (
                <div className="mt-2 break-words">
                  <p className="font-semibold text-[#0E7490]">{origin.label}</p>
                  {nearest !== null && (
                    <p className="mt-1 text-xs text-[#506581]">
                      Cách điểm đã chọn gần nhất có tọa độ khoảng {formatMeters(nearest)} đường chim bay.
                    </p>
                  )}
                  <button disabled={busy} onClick={() => setOrigin(null)}
                          className="mt-2 py-1 text-xs font-bold text-red-700">Bỏ điểm xuất phát</button>
                </div>
              ) : (
                <p className="mt-1 text-[13px] leading-5 text-[#506581]">
                  Không bắt buộc. Nếu chọn, thời gian đến điểm đầu tiên sẽ tính từ nơi bạn xuất phát.
                </p>
              )}
            </section>
          )}

          <div className="mb-3 mt-6 flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Địa điểm đã chọn</h2>
            <span className="rounded-full bg-[#D3F5F9] px-3 py-1 font-bold text-[#0E7490]">{places.length}</span>
          </div>

          {!places.length ? (
            <div className="rounded-2xl bg-white p-6 text-center">
              <Icon name="location_off" className="text-4xl text-[#0891B2]" />
              <p className="font-bold">Chưa có địa điểm nào</p>
              {editable && <p className="mt-1 text-sm">Hãy chọn ít nhất một địa điểm trước khi tạo lịch trình.</p>}
            </div>
          ) : (
            <>
              <ul className="grid gap-3">
                {places.map((p) => (
                  <li key={p.placeId} className="flex gap-2 rounded-2xl bg-white p-3 shadow-sm">
                    <Link to={`${suggestionPath(String(p.placeId))}?planId=${id}`}
                          aria-label={`Xem chi tiết ${p.name}`} className="flex min-w-0 flex-1 gap-3">
                      <div className="relative flex min-h-28 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#E4F6F8] sm:w-28">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                        ) : <Icon name="landscape" className="text-4xl text-[#70B4BB]" />}
                      </div>
                      <div className="min-w-0 text-xs leading-5 text-[#506581]">
                        <h3 className="line-clamp-2 break-words text-[15px] font-bold text-[#13364A]">{p.name}</h3>
                        <p className="mt-1 line-clamp-2 break-words">{p.address || p.province || 'Chưa cập nhật địa chỉ'}</p>
                        <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
                          {p.categoryName && <span className="rounded-full bg-[#F0F1FF] px-2">{p.categoryName}</span>}
                          {!coordinates(p.latitude, p.longitude) && (
                            <span className="rounded-full bg-amber-50 px-2 text-amber-800">Thiếu tọa độ</span>
                          )}
                        </div>
                        {p.transportSuggestion && <p>{transport[p.transportSuggestion]}</p>}
                        <p className="mt-1 font-bold text-[#0E7490]">{cost(p, plan.currency)}</p>
                      </div>
                    </Link>
                    {editable && (
                      <button disabled={busy} aria-label={`Bỏ ${p.name} khỏi kế hoạch`}
                              onClick={() => setRemoving(p)}
                              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F0F1FF] disabled:opacity-50">
                        <Icon name={pending === p.placeId ? 'hourglass_empty' : 'delete'} className="text-xl" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <CostSummary places={places} currency={plan.currency} />
            </>
          )}

          {editable ? (
            <div className="fixed inset-x-0 bottom-[62px] z-20 border-t border-slate-100 bg-white p-3 md:static md:mt-4 md:rounded-2xl">
              {generating && <p role="status" className="mb-2 text-center text-xs text-[#0E7490]">
                Đang nhóm các điểm gần nhau và kiểm tra giờ mở cửa…
              </p>}
              <div className={showTop ? 'flex gap-2 pr-14 lg:pr-0' : 'flex gap-2'}>
                <button disabled={busy || choosing} className={`${secondary} flex-1`} onClick={() => navigate(suggestions)}>
                  Thêm địa điểm
                </button>
                <button disabled={busy || choosing || !days || !places.length}
                        onClick={() => void submit('generate')} className={`${primary} flex-[1.4]`}>
                  {generating ? 'Đang xếp lịch…' : 'Tự động tạo lịch trình'}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-2xl bg-white p-4 text-sm">
              <p>Chỉ có thể thay đổi địa điểm khi kế hoạch ở trạng thái nháp hoặc đã lên kế hoạch.</p>
              <Link to={CLIENT_ROUTES.TRIPS} className="mt-2 inline-block font-bold text-[#0E7490]">
                Về danh sách chuyến đi
              </Link>
            </div>
          )}
        </>
      )}

      {choosing && (
        <OriginDialog key={String(locationEnabled)} gps={locationEnabled}
                      onClose={() => setChoosing(false)}
                      onPick={(value) => { setOrigin(value); setChoosing(false); }} />
      )}
      {removing && (
        <ConfirmDialog title="Bỏ địa điểm đã chọn" danger confirmLabel="Bỏ địa điểm"
                       message={`Bạn có chắc muốn bỏ “${removing.name}” khỏi kế hoạch?`}
                       onConfirm={() => void submit(removing.placeId)} onClose={() => setRemoving(null)} />
      )}
    </div>
  );
}
