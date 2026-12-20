import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/shared/components';
import { ClientApiError } from '@/client/api/http';
import { mapsApi } from '@/client/api/mapsApi';
import type { GoongVehicle, ItineraryActivity } from '@/client/api/tripFlowApi';
import { useClientSettings } from '@/client/traveller/clientSettings';
import { hasTimeSlot } from '@/client/traveller/dayTravel';
import type { Coordinate } from '@/client/traveller/navigation/geo';
import type { GpsTracker } from '@/client/traveller/navigation/useGpsTracker';
import TravelMap, { type MapPoint, type TravelMapHandle } from '@/client/traveller/components/TravelMap';

type Props = {
  dayNumber: number;
  activities: ItineraryActivity[];
  vehicle?: GoongVehicle | null;
  gps: GpsTracker;
};

type Stop = { id: string; name: string; number: number; point: Coordinate | null };
type Part = { from: number; to: number; path: Coordinate[] };
type Result = { parts: Part[]; failed: string[]; limited: boolean; retryAt: number };

const modes: Record<GoongVehicle, string> = {
  car: 'Ô tô', bike: 'Xe máy', taxi: 'Taxi', truck: 'Xe tải', hd: 'Xe tải nặng',
};

const button = 'inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-100 bg-white px-3 py-2 text-xs font-bold text-cyan-800 hover:bg-cyan-50 disabled:opacity-50';

const height = 'h-[320px] sm:h-[380px] xl:h-[440px]';

// Chỉ lưu hình dạng từng chặng trong bộ nhớ của tab.
const cache = new Map<string, { path: Coordinate[]; expires: number }>();
const pending = new Map<string, Promise<Coordinate[]>>();

const TTL = 5 * 60_000;
const MAX_ROUTES = 128;

let limitedUntil = 0;
let unavailableUntil = 0;

function valid(lat: number | null, lng: number | null) {
  return lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)
    && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

function same(a: Coordinate, b: Coordinate) {
  return a[0] === b[0] && a[1] === b[1];
}

// Polyline của Goong dùng thứ tự vĩ độ, kinh độ và độ chính xác 1e-5.
function decode(encoded: string): Coordinate[] {
  let cursor = 0;
  let lat = 0;
  let lng = 0;

  const path: Coordinate[] = [];

  function delta() {
    let value = 0;

    for (let shift = 0; shift <= 25 && cursor < encoded.length; shift += 5) {
      const byte = encoded.charCodeAt(cursor++) - 63;

      if (byte < 0 || byte > 63) break;

      value |= (byte & 31) << shift;

      if (byte < 32) return value & 1 ? ~(value >> 1) : value >> 1;
    }

    throw new Error('Dữ liệu tuyến đường bị lỗi.');
  }

  while (cursor < encoded.length) {
    lat += delta();
    lng += delta();

    const point: Coordinate = [lat / 1e5, lng / 1e5];

    if (!valid(...point)) {
      throw new Error('Tọa độ tuyến đường không hợp lệ.');
    }

    if (!path.length || !same(path[path.length - 1], point)) {
      path.push(point);
    }
  }

  if (path.length < 2) {
    throw new Error('Tuyến đường chưa đủ dữ liệu.');
  }

  return path;
}

async function getLeg(
  from: Coordinate,
  to: Coordinate,
  vehicle: GoongVehicle,
) {
  // Phân biệt hai chiều đường và từng phương tiện.
  const key = JSON.stringify([vehicle, from, to]);
  const now = Date.now();
  const hit = cache.get(key);

  if (hit && hit.expires > now) return hit.path;

  if (hit) cache.delete(key);

  const running = pending.get(key);

  if (running) return running;

  if (now < Math.max(limitedUntil, unavailableUntil)) {
    throw new Error('Đang tạm dừng chỉ đường.');
  }

  const request = mapsApi.directions({
    fromLat: from[0],
    fromLng: from[1],
    toLat: to[0],
    toLng: to[1],
    vehicle,
  }).then((route) => {
    const path = decode(route.polyline);

    if (cache.size >= MAX_ROUTES) {
      const first = cache.keys().next().value;

      if (first !== undefined) cache.delete(first);
    }

    cache.set(key, {
      path,
      expires: Date.now() + TTL,
    });

    return path;
  }).catch((error: unknown) => {
    const status = error instanceof ClientApiError
      ? error.status
      : 0;

    const message = error instanceof Error
      ? error.message
      : '';

    if (
      status === 429 ||
      /OVER_(RATE|QUERY|DAILY)_LIMIT|RESOURCE_EXHAUSTED|TOO_MANY_REQUESTS/i.test(message)
    ) {
      limitedUntil = Date.now() + 30_000;
    } else if (
      error instanceof ClientApiError &&
      (status === 0 || status >= 500)
    ) {
      unavailableUntil = Date.now() + 5_000;
    }

    throw error;
  }).finally(() => pending.delete(key));

  pending.set(key, request);

  return request;
}

function seconds(time: string | null) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d(?:\.\d+)?))?$/.exec(time ?? '');

  return match
    ? +match[1] * 3600 + +match[2] * 60 + Number(match[3] ?? 0)
    : NaN;
}

function orderedStops(activities: ItineraryActivity[]): Stop[] {
  return activities
    .filter((a) =>
      (a.status === 'PLANNED' || a.status === undefined) &&
      hasTimeSlot(a) &&
      seconds(a.startTime) < seconds(a.endTime)
    )
    .sort((a, b) => a.itemOrder - b.itemOrder)
    .map((a, i) => {
      const {
        latitude: lat,
        longitude: lng,
      } = a;

      return {
        id: String(a.itemId),
        name: a.placeName,
        number: i + 1,
        point: lat != null && lng != null && valid(lat, lng)
          ? [lat, lng]
          : null,
      };
    });
}

async function loadRoute(
  stops: Stop[],
  vehicle: GoongVehicle,
  cancelled: () => boolean,
) {
  const parts: Part[] = [];
  const failed: string[] = [];

  // Duyệt danh sách gốc, giữ cả các vị trí thiếu tọa độ để tránh nối tắt.
  for (let i = 1; i < stops.length; i++) {
    if (cancelled()) return null;

    const from = stops[i - 1].point;
    const to = stops[i].point;

    if (!from || !to) continue;

    const last = parts.at(-1);

    if (same(from, to)) {
      if (last?.to === i) last.to = i + 1;

      continue;
    }

    try {
      const path = await getLeg(from, to, vehicle);

      if (cancelled()) return null;

      // Chỉ ghép hai chặng liền nhau và có chung đầu mút.
      if (
        last?.to === i &&
        same(last.path[last.path.length - 1], path[0])
      ) {
        for (let j = 1; j < path.length; j++) {
          last.path.push(path[j]);
        }

        last.to = i + 1;
      } else {
        parts.push({
          from: i,
          to: i + 1,
          path: [...path],
        });
      }
    } catch {
      failed.push(`${i} → ${i + 1}`);
    }
  }

  return {
    parts,
    failed,
    limited: limitedUntil > Date.now(),
    retryAt: Math.max(limitedUntil, unavailableUntil),
  };
}

export default function DailyItineraryMap({
                                            activities,
                                            dayNumber,
                                            vehicle,
                                            gps,
                                          }: Props) {
  const stops = useMemo(
    () => orderedStops(activities),
    [activities],
  );

  const key = JSON.stringify([
    dayNumber,
    vehicle,
    stops.map((s) => [s.id, s.point]),
  ]);

  return (
    <DayRoute
      key={key}
      stops={stops}
      dayNumber={dayNumber}
      vehicle={vehicle}
      gps={gps}
    />
  );
}

function DayRoute({
                    stops,
                    dayNumber,
                    vehicle,
                    gps,
                  }: Omit<Props, 'activities'> & { stops: Stop[] }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<TravelMapHandle>(null);

  const { locationEnabled } = useClientSettings();

  const [ready, setReady] = useState(false);

  const [active, setActive] =
    useState<string | null>(null);

  const [selected, setSelected] = useState(0);

  const [result, setResult] =
    useState<Result | null>(null);

  const [attempt, setAttempt] = useState(0);

  const [remaining, setRemaining] = useState(0);

  const focusGps = useRef(false);

  const fix = locationEnabled ? gps.fix : null;

  const points = useMemo<MapPoint[]>(
    () => stops.flatMap((s) => s.point ? [{
      id: s.id,
      coordinate: s.point,
      label: String(s.number),
      title: s.name,
    }] : []),
    [stops],
  );

  const missing = stops.length - points.length;

  const canRoute = stops.some((s, i) => {
    const prev = stops[i - 1]?.point;

    return prev && s.point && !same(prev, s.point);
  });

  // Chỉ khởi tạo bản đồ một lần khi cuộn đến gần.
  useEffect(() => {
    const element = container.current;

    if (!element || !points.length) return;

    if (typeof IntersectionObserver === 'undefined') {
      setReady(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setReady(true);
          observer.disconnect();
        }
      },
      {
        rootMargin: '200px',
      },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [points.length]);

  useEffect(() => {
    if (!ready || !vehicle || !canRoute) return;

    let cancelled = false;

    loadRoute(stops, vehicle, () => cancelled)
      .then((value) => {
        if (cancelled || !value) return;

        setResult(value);

        setRemaining(
          Math.max(
            0,
            Math.ceil((value.retryAt - Date.now()) / 1000),
          ),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    ready,
    stops,
    vehicle,
    canRoute,
    attempt,
  ]);

  useEffect(() => {
    if (
      !result?.failed.length ||
      result.retryAt <= Date.now()
    ) {
      setRemaining(0);
      return;
    }

    const timer = window.setInterval(() => {
      const left = Math.max(
        0,
        Math.ceil((result.retryAt - Date.now()) / 1000),
      );

      setRemaining(left);

      if (!left) window.clearInterval(timer);
    }, 500);

    return () => window.clearInterval(timer);
  }, [result]);

  useEffect(() => {
    if (!locationEnabled) {
      focusGps.current = false;
    }

    if (focusGps.current && fix && map.current) {
      focusGps.current = false;

      map.current.focus(fix.coordinate, 15);
    }
  }, [fix, locationEnabled]);

  const parts = result?.parts ?? [];
  const current = parts[selected];
  const failed = result?.failed ?? [];

  const loading =
    ready &&
    vehicle &&
    canRoute &&
    !result;

  const complete =
    !missing &&
    !failed.length &&
    parts.length === 1;

  function selectActivity(id: string) {
    setActive(id);

    const item = document.getElementById(
      `itinerary-activity-${id}`,
    );

    item?.focus({
      preventScroll: true,
    });

    item?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }

  function locate() {
    if (!locationEnabled) return;

    if (fix) {
      map.current?.focus(fix.coordinate, 15);
    } else {
      focusGps.current = true;
      gps.retry();
    }
  }

  return (
    <div
      ref={container}
      className="min-w-0 overflow-hidden rounded-2xl border border-[#DCE9EA] bg-white"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-3">
        <div className="flex items-center gap-2">
          <Icon
            name="map"
            className="text-2xl text-cyan-700"
          />

          <div>
            <h4 className="text-sm font-extrabold text-[#163142]">
              Bản đồ ngày {dayNumber}
            </h4>

            <p className="text-xs text-slate-600">
              {points.length}/{stops.length} điểm có tọa độ
            </p>
          </div>
        </div>

        {points.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              disabled={!ready}
              onClick={() => {
                focusGps.current = false;

                if (complete) {
                  map.current?.fitRoute();
                } else {
                  map.current?.fitAll();
                }
              }}
            >
              <Icon
                name="fit_screen"
                className="text-lg"
              />

              {complete ? 'Toàn tuyến' : 'Tất cả ghim'}
            </button>

            <button
              type="button"
              className={button}
              disabled={!ready || !locationEnabled}
              onClick={locate}
            >
              <Icon
                name="my_location"
                className="text-lg"
              />

              Vị trí của tôi
            </button>
          </div>
        )}
      </header>

      {!points.length ? (
        <div className="flex flex-col items-center gap-2 bg-slate-50 p-6 text-center text-sm text-slate-600">
          <Icon
            name="location_off"
            className="text-3xl"
          />

          {stops.length
            ? 'Chưa có tọa độ để hiển thị bản đồ.'
            : 'Ngày này chưa có hoạt động đã xếp giờ.'}
        </div>
      ) : ready ? (
        <TravelMap
          ref={map}
          points={points}
          activeId={active}
          center={points[0].coordinate}
          route={false}
          routeCoordinates={current?.path ?? null}
          onSelect={selectActivity}
          userLocation={fix?.coordinate ?? null}
          userHeading={fix?.heading ?? null}
          userAccuracy={fix?.accuracy ?? null}
          followUser={false}
          className={height}
        />
      ) : (
        <div
          className={
            height +
            ' flex items-center justify-center bg-slate-50 text-sm'
          }
        >
          Đang chuẩn bị bản đồ…
        </div>
      )}

      <div className="space-y-3 border-t border-slate-100 p-3 text-xs leading-5 text-slate-600">
        {points.length > 0 && (
          <div className="flex items-center gap-2">
            <Icon
              name={
                fix
                  ? 'my_location'
                  : 'location_searching'
              }
              className="text-lg text-cyan-700"
            />

            <span>
              {locationEnabled
                ? gps.message
                : 'Định vị đang tắt trong Cài đặt.'}
            </span>
          </div>
        )}

        {missing > 0 && (
          <p className="rounded-xl bg-amber-50 p-2 text-amber-900">
            Có {missing} điểm thiếu tọa độ. Các chặng đi qua
            những điểm này được để trống.
          </p>
        )}

        {loading && (
          <p
            role="status"
            className="text-cyan-800"
          >
            Đang tải tuyến đường...
          </p>
        )}

        {!vehicle && canRoute && (
          <p>
            Phương tiện đã chọn chưa hỗ trợ chỉ đường.
            Bản đồ chỉ hiển thị ghim.
          </p>
        )}

        {!missing && !canRoute && points.length > 1 && (
          <p>
            Các hoạt động có cùng tọa độ.
          </p>
        )}

        {failed.length > 0 && (
          <div
            role="alert"
            className="space-y-2 rounded-xl bg-amber-50 p-3 text-amber-950"
          >
            {result?.limited && (
              <p className="font-bold">
                Goong đang giới hạn lượt gọi chỉ đường.
              </p>
            )}

            <p>
              Chưa tải được chặng {failed.join(', ')}.
            </p>

            <button
              type="button"
              className={button}
              disabled={remaining > 0}
              onClick={() => {
                setResult(null);
                setSelected(0);
                setAttempt((n) => n + 1);
              }}
            >
              <Icon
                name="refresh"
                className="text-base"
              />

              {remaining > 0
                ? `Thử lại sau ${remaining} giây`
                : 'Thử lại tuyến đường'}
            </button>
          </div>
        )}

        {current && vehicle && (
          <div className="space-y-2">
            <p className="flex items-center gap-2 font-bold text-cyan-800">
              <span className="h-1 w-6 shrink-0 rounded-full bg-cyan-600" />

              {complete
                ? 'Tuyến đường theo thứ tự lịch trình'
                : `Đang hiện đoạn ${current.from} → ${current.to}`}

              {' · '}{modes[vehicle]}
            </p>

            {parts.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <span>Chọn đoạn đường</span>

                {parts.map((part, i) => (
                  <button
                    type="button"
                    key={part.from}
                    aria-pressed={i === selected}
                    className={
                      button +
                      ' aria-pressed:border-cyan-700 aria-pressed:bg-cyan-50'
                    }
                    onClick={() => {
                      focusGps.current = false;

                      setSelected(i);

                      map.current?.fitPoints(part.path);
                    }}
                  >
                    {part.from} → {part.to}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {!!stops.length && (
          <>
            <p>
              Chọn ghim hoặc tên địa điểm để xem hoạt động
              trong lịch trình.
            </p>

            <ol className="flex flex-wrap gap-2">
              {stops.map((s) => (
                <li
                  key={s.id}
                  className="min-w-0 max-w-full"
                >
                  <button
                    type="button"
                    onClick={() => selectActivity(s.id)}
                    aria-pressed={active === s.id}
                    className={
                      button +
                      ' max-w-full text-left aria-pressed:bg-cyan-100'
                    }
                  >
                    <span className="shrink-0 font-extrabold">
                      {s.number}.
                    </span>

                    <span className="min-w-0 break-words">
                      {s.name}

                      {!s.point && (
                        <span className="text-amber-800">
                          {' · '}Thiếu tọa độ
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}