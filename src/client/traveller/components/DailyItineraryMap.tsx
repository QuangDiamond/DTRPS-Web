import { useEffect, useMemo, useRef, useState } from 'react';

import { Icon } from '@/shared/components';
import { mapsApi } from '@/client/api/mapsApi';
import type {
  GpsTracker,
} from '@/client/traveller/navigation/useGpsTracker';

import type {
  ItineraryActivity,
  GoongVehicle,
} from '@/client/api/tripFlowApi';

import TravelMap, {
  type MapPoint,
  type TravelMapHandle,
} from '@/client/traveller/components/TravelMap';

type Coordinate = [number, number];

interface DailyItineraryMapProps {
  dayNumber: number;
  activities: ItineraryActivity[];
  vehicle?: GoongVehicle | null;
  gps: GpsTracker;
}

interface RouteResult {
  key: string;
  coordinates: Coordinate[] | null;
}

// Giải mã encoded polyline do Goong trả về.
function decodePolyline(encoded: string): Coordinate[] {
  const coordinates: Coordinate[] = [];

  let index = 0;
  let latitude = 0;
  let longitude = 0;

  function readValue(): number {
    let result = 0;
    let shift = 0;
    let byte: number;

    do {
      if (index >= encoded.length || shift > 30) {
        throw new Error('Invalid polyline');
      }

      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    return result & 1
      ? ~(result >> 1)
      : result >> 1;
  }

  while (index < encoded.length) {
    latitude += readValue();
    longitude += readValue();

    coordinates.push([
      latitude / 1e5,
      longitude / 1e5,
    ]);
  }

  return coordinates;
}

export default function DailyItineraryMap({
                                            dayNumber,
                                            activities,
                                            vehicle,
                                            gps,
                                          }: DailyItineraryMapProps) {
  const mapRef = useRef<TravelMapHandle>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [visible, setVisible] = useState(false);
  const [started, setStarted] = useState(false);

  const [activeId, setActiveId] =
    useState<string | null>(null);

  const [routeResult, setRouteResult] =
    useState<RouteResult | null>(null);

  // Sắp xếp marker theo đúng thứ tự lịch trình.
  const points = useMemo<MapPoint[]>(() => {
    return [...activities]
      .sort((a, b) => a.itemOrder - b.itemOrder)
      .flatMap((activity, index) => {
        const lat = activity.latitude;
        const lng = activity.longitude;

        if (
          lat == null ||
          lng == null ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          Math.abs(lat) > 90 ||
          Math.abs(lng) > 180
        ) {
          return [];
        }

        return [
          {
            id: String(activity.itemId),
            coordinate: [lat, lng] as Coordinate,
            label: String(index + 1),
            title: activity.placeName,
          },
        ];
      });
  }, [activities]);

  const missingCount =
    activities.length - points.length;

  const routeKey = JSON.stringify({
    vehicle,
    missingCount,
    points: points.map((point) => ({
      id: point.id,
      coordinate: point.coordinate,
    })),
  });

  // Chỉ tải bản đồ khi người dùng cuộn đến gần ngày đó.
  useEffect(() => {
    const element = containerRef.current;

    if (!element) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      setStarted(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(entry.isIntersecting);

        if (entry.isIntersecting) {
          setStarted(true);
        }
      },
      {
        rootMargin: '200px',
      },
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  // Lấy tuyến đường thực tế giữa các điểm liên tiếp.
  useEffect(() => {
    if (
      !started ||
      !vehicle ||
      points.length < 2 ||
      missingCount > 0
    ) {
      return;
    }

    let cancelled = false;

    async function loadDailyRoute() {
      try {
        const allCoordinates: Coordinate[] = [];

        for (let i = 0; i < points.length - 1; i++) {
          if (cancelled) return;

          const from = points[i].coordinate;
          const to = points[i + 1].coordinate;

          // Hai hoạt động có cùng tọa độ.
          if (from[0] === to[0] && from[1] === to[1]) {
            allCoordinates.push(from, to);
            continue;
          }

          const route = await mapsApi.directions({
            fromLat: from[0],
            fromLng: from[1],
            toLat: to[0],
            toLng: to[1],
            vehicle: vehicle!,
          });

          if (cancelled) return;

          if (!route.polyline) {
            throw new Error('Route has no polyline');
          }

          const coordinates = decodePolyline(
            route.polyline,
          );

          if (coordinates.length < 2) {
            throw new Error('Invalid route');
          }

          allCoordinates.push(...coordinates);
        }

        if (!cancelled) {
          setRouteResult({
            key: routeKey,
            coordinates: allCoordinates,
          });
        }
      } catch {
        if (!cancelled) {
          setRouteResult({
            key: routeKey,
            coordinates: null,
          });
        }
      }
    }

    void loadDailyRoute();

    return () => {
      cancelled = true;
    };
  }, [
    started,
    points,
    vehicle,
    missingCount,
    routeKey,
  ]);

  const currentResult =
    routeResult?.key === routeKey
      ? routeResult
      : null;

  const routeCoordinates =
    currentResult?.coordinates ?? null;

  const loading =
    started &&
    Boolean(vehicle) &&
    points.length > 1 &&
    missingCount === 0 &&
    currentResult === null;

  const routeFailed =
    currentResult !== null &&
    currentResult.coordinates === null;

  const handleSelect = (id: string) => {
    setActiveId(id);

    document
      .getElementById(`itinerary-activity-${id}`)
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
  };

  return (
    <div
      ref={containerRef}
      className="overflow-hidden rounded-2xl border border-[#DCE9EA] bg-white"
    >
      {/* Tiêu đề bản đồ */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EDED] px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon
            name="map"
            className="text-[22px] text-[#0891B2]"
          />

          <div>
            <h4 className="text-sm font-extrabold text-[#163142]">
              Bản đồ ngày {dayNumber}
            </h4>

            <p className="mt-0.5 text-xs text-[#61757A]">
              {points.length} địa điểm trên bản đồ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (routeCoordinates) {
              mapRef.current?.fitRoute();
            } else {
              mapRef.current?.fitAll();
            }
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#DBE8EA] bg-white px-2.5 py-2 text-xs font-semibold text-[#0E7490] hover:bg-[#ECF7F9]"
        >
          <Icon
            name="fit_screen"
            className="text-[17px]"
          />
          Toàn tuyến
        </button>
        <button
          type="button"
          onClick={() => {
            const coordinate = gps.fix?.coordinate;

            if (coordinate) {
              mapRef.current?.focus(coordinate, 15);
            } else {
              gps.retry();
            }
          }}
          className="inline-flex items-center gap-1
    rounded-lg border border-[#DBE8EA]
    bg-white px-2.5 py-2 text-xs font-semibold
    text-[#0E7490] hover:bg-[#ECF7F9]"
        >
          <Icon
            name="my_location"
            className="text-[17px]"
          />

          Vị trí của tôi
        </button>
      </div>

      {/* Bản đồ Goong */}
      {points.length > 0 ? (
        visible ? (
          <TravelMap
            ref={mapRef}
            points={points}
            activeId={activeId}
            center={points[0].coordinate}
            route={missingCount === 0}
            routeCoordinates={routeCoordinates}

            userLocation={gps.fix?.coordinate ?? null}
            userHeading={gps.fix?.heading ?? null}
            userAccuracy={gps.fix?.accuracy ?? null}
            followUser={false}

            onSelect={handleSelect}
            className="h-[320px] sm:h-[380px] xl:h-[440px]"
          />
        ) : (
          <div className="flex h-[320px] items-center justify-center bg-[#F0F7F7] text-xs text-[#61757A] sm:h-[380px] xl:h-[440px]">
            Bản đồ ngày {dayNumber}
          </div>
        )
      ) : (
        <div className="flex h-64 flex-col items-center justify-center gap-2 bg-[#F5F9F9] p-4 text-center">
          <Icon
            name="location_off"
            className="text-[35px] text-[#8BB2B6]"
          />

          <p className="text-sm text-[#61757A]">
            Chưa có tọa độ để hiển thị bản đồ.
          </p>
        </div>
      )}

      {/* Trạng thái và chú thích tuyến đường */}
      <div className="space-y-2 border-t border-[#E5EDED] p-3 text-xs text-[#61757A]">
        <div
          className={`flex items-center gap-2 rounded-lg p-2 ${
            gps.fix && !gps.fix.lowAccuracy
              ? 'bg-blue-50 text-blue-700'
              : 'bg-amber-50 text-amber-700'
          }`}
        >
          <Icon
            name={gps.fix ? 'my_location' : 'location_searching'}
            className="text-[18px]"
          />

          <span>
    {gps.message}
  </span>
        </div>

        {gps.fix && (
          <p className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
            Vị trí hiện tại của bạn
          </p>
        )}
        {loading && (
          <p className="flex items-center gap-2 text-[#0E7490]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#B2D9DD] border-t-[#0E7490]" />
            Đang tải tuyến đường...
          </p>
        )}

        {missingCount > 0 && (
          <p className="flex items-center gap-2 text-amber-700">
            <Icon
              name="warning"
              className="text-[17px]"
            />
            Có {missingCount} địa điểm thiếu tọa độ.
            Chưa thể vẽ đầy đủ tuyến đường.
          </p>
        )}

        {routeFailed && (
          <p className="flex items-center gap-2 text-amber-700">
            <Icon
              name="warning"
              className="text-[17px]"
            />
            Chưa tải được tuyến đường thực tế.
            Đường nét đứt chỉ mang tính minh họa.
          </p>
        )}

        {!vehicle &&
          points.length > 1 &&
          missingCount === 0 && (
            <p className="text-amber-700">
              Chưa có tuyến chỉ đường cho phương tiện
              đã chọn. Đường nét đứt chỉ mang tính minh họa.
            </p>
          )}

        {routeCoordinates && (
          <p className="flex items-center gap-2">
            <span className="h-1 w-7 rounded-full bg-[#0891B2]" />
            Tuyến đường theo thứ tự lịch trình
            {vehicle === 'bike'
              ? ' · Xe máy'
              : ' · Ô tô'}
          </p>
        )}

        <p className="flex items-start gap-2">
          <Icon
            name="info"
            className="shrink-0 text-[17px] text-[#0891B2]"
          />

          Bấm vào ghim trên bản đồ để xem hoạt động
          tương ứng trong lịch trình.
        </p>
      </div>
    </div>
  );
}