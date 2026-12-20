import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { Icon } from '@/shared/components';
import { distanceMeters } from '@/shared/components/mapTypes';
import { ClientApiError, errorMessage } from '@/client/api/http';
import { mapsApi, type NearbyPlace } from '@/client/api/mapsApi';
import { updateClientSetting, useClientSettings } from '@/client/traveller/clientSettings';

import {
  tripFlowApi,
  type GoongRoute,
  type GoongVehicle,
  type ItineraryActivity,
  type ItineraryOverview,
  type NextTripRoute,
  type TripProgressResponse,
} from '@/client/api/tripFlowApi';

import { CLIENT_ROUTES, itineraryDayPath } from '@/client/routePaths';

import HorizontalScrollRow from '@/client/traveller/components/HorizontalScrollRow';
import StopReviewCard from '@/client/traveller/components/StopReviewCard';
import TodayWeatherCard from '@/client/traveller/components/TodayWeatherCard';

import {
  arrivalRadius,
  buildRouteIndex,
  distanceBetween,
  formatMeters,
  formatSeconds,
  maneuverIcon,
  snapToRoute,
  stepPositions,
  upcomingStep,
} from '@/client/traveller/navigation/geo';

import { useGpsTracker } from '@/client/traveller/navigation/useGpsTracker';
import { useClientI18n } from '@/client/i18n/clientI18nContext';
import { speakNavigation, stopWebSpeech } from '@/client/traveller/navigation/voice';

import TravelMap, {
  type MapPoint,
  type RouteOptionOverlay,
  type TravelMapHandle,
} from '@/client/traveller/components/TravelMap';

import { ConfirmDialog, NoticeToast } from '@/client/ui/Overlay';

import { useNotice } from '@/client/ui/useNotice';

type Coordinate = [number, number];

type Dialog = 'exit' | 'skip' | 'finish' | 'done' | null;

// ======================================================
// GIẢI MÃ ENCODED POLYLINE GOONG
// ======================================================

function decodePolyline(encoded: string): Coordinate[] {
  const coordinates: Coordinate[] = [];

  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    const numbers: number[] = [];

    for (let coordinateIndex = 0; coordinateIndex < 2; coordinateIndex++) {
      let shift = 0;
      let result = 0;
      let byte: number;

      do {
        if (index >= encoded.length || shift > 30) {
          return [];
        }

        const code = encoded.charCodeAt(index++);

        // Ký tự polyline hợp lệ nằm trong khoảng 63..126 ('?'..'~').
        if (code < 63 || code > 126) {
          return [];
        }

        byte = code - 63;

        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);

      numbers.push(result & 1 ? ~(result >> 1) : result >> 1);
    }

    latitude += numbers[0];
    longitude += numbers[1];

    const lat = latitude / 1e5;
    const lng = longitude / 1e5;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      return [];
    }

    coordinates.push([lat, lng]);
  }

  return coordinates;
}

// ======================================================
// KIỂM TRA TỌA ĐỘ ĐỊA ĐIỂM
// ======================================================

function hasCoordinates(activity: ItineraryActivity): activity is ItineraryActivity & {
  latitude: number;
  longitude: number;
} {
  return (
    typeof activity.latitude === 'number' &&
    typeof activity.longitude === 'number' &&
    Number.isFinite(activity.latitude) &&
    Number.isFinite(activity.longitude) &&
    Math.abs(activity.latitude) <= 90 &&
    Math.abs(activity.longitude) <= 180
  );
}

function travelTime(value: string | null | undefined) {
  return value ? value.slice(0, 5) : '--:--';
}

const VEHICLES: {
  value: GoongVehicle;
  label: string;
  icon: string;
}[] = [
  { value: 'car', label: 'Ô tô', icon: 'directions_car' },
  { value: 'bike', label: 'Xe máy', icon: 'two_wheeler' },
];

/** Thời gian ngắn gọn dưới icon phương tiện, kiểu Google Maps: "55 phút", "1 giờ 22". */
function shortDuration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} phút`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} giờ ${rest}` : `${hours} giờ`;
}

// ======================================================
// TRANG BẢN ĐỒ CHUYẾN ĐI TRỰC TIẾP
// ======================================================

export default function TripLiveMapPage() {
  const { day: rawDay } = useParams<{ day: string }>();

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const mapRef = useRef<TravelMapHandle>(null);
  const [notice, showNotice] = useNotice();

  const dayNumber = Number(rawDay);
  const planId = Number(searchParams.get('planId'));

  const validIds =
    Number.isSafeInteger(planId) && planId > 0 && Number.isSafeInteger(dayNumber) && dayNumber > 0;

  const detailUrl = validIds
    ? `${itineraryDayPath(dayNumber)}?planId=${planId}`
    : CLIENT_ROUTES.TRIPS;

  // ====================================================
  // STATE — DỮ LIỆU BACKEND
  // ====================================================

  const [overview, setOverview] = useState<ItineraryOverview | null>(null);

  const [progress, setProgress] = useState<TripProgressResponse | null>(null);

  const [loading, setLoading] = useState(true);

  const [loadError, setLoadError] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);

  const [dialog, setDialog] = useState<Dialog>(null);

  // Vừa bấm "Đã đến" cho chặng này — màn hình đứng lại ở chặng này để xem thời tiết/đánh giá,
  // chưa nhảy sang chặng kế tiếp cho tới khi bấm "Tiếp tục".
  const [arrivedStopId, setArrivedStopId] = useState<number | null>(null);

  // ====================================================
  // STATE — GPS VÀ GOONG
  // ====================================================

  // Chế độ dẫn đường: camera bám theo vị trí, xoay theo hướng đi.
  const [following, setFollowing] = useState(false);

  // Chặng đang bấm xem trước vị trí trên bản đồ (chỉ soi vị trí, không đổi chặng hiện tại).
  const [previewStopId, setPreviewStopId] = useState<number | null>(null);

  // Toàn màn hình kiểu Google Maps sau khi bấm "Bắt đầu dẫn đường".
  const [navMode, setNavMode] = useState(false);

  // Mobile: bottom sheet thông tin (ẩn/hiện được) khi đang ở chế độ dẫn đường.
  const [panelOpen, setPanelOpen] = useState(false);

  // Desktop: sidebar thông tin bên trái, mặc định mở; ẩn để bản đồ rộng hết thân trang.
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Đang chờ người dùng bấm lên bản đồ để chọn vị trí xuất phát.
  const [picking, setPicking] = useState(false);

  const { lang } = useClientI18n();
  // Lớp bản đồ và giọng đọc: giữ nguyên xuyên suốt cả ngày (không reset khi sang điểm tiếp theo).
  const [satellite, setSatellite] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Tuyến thay thế của chặng hiện tại (0 = tuyến chính do Goong đề xuất).
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [showRoutesPanel, setShowRoutesPanel] = useState(false);

  // Ghé tạm cây xăng (detour): tuyến tới cây xăng thay tuyến chính cho tới khi quay lại.
  const [gasStations, setGasStations] = useState<NearbyPlace[]>([]);
  const [gasLoading, setGasLoading] = useState(false);
  const [gasError, setGasError] = useState<string | null>(null);
  const [showGasPanel, setShowGasPanel] = useState(false);
  const [detourStop, setDetourStop] = useState<NearbyPlace | null>(null);
  const [detourRoute, setDetourRoute] = useState<GoongRoute | null>(null);
  const [detourLoading, setDetourLoading] = useState(false);
  const lastSpokenRef = useRef<string | null>(null);
  const legAnnouncedRef = useRef<string | null>(null);
  const satelliteMountedRef = useRef(false);

  const [vehicle, setVehicle] = useState<GoongVehicle>('car');

  const [route, setRoute] = useState<NextTripRoute | null>(null);

  // Thời gian tuyến nhanh nhất đã tính cho từng phương tiện (theo chặng), để hiện dưới icon.
  // Chỉ dùng kết quả đã có — không gọi Goong thêm cho phương tiện chưa chọn.
  const [vehicleEta, setVehicleEta] = useState<
    Partial<Record<GoongVehicle, { itemId: number; seconds: number }>>
  >({});

  const [routeLoading, setRouteLoading] = useState(false);

  const [routeError, setRouteError] = useState<string | null>(null);

  const [rerouteVersion, setRerouteVersion] = useState(0);

  const mountedRef = useRef(false);

  const routeSequence = useRef(0);

  const lastRouteRequest = useRef<{
    itemId: number;
    location: Coordinate;
    vehicle: GoongVehicle;
    time: number;
  } | null>(null);

  // Vị trí hiện tại đang nằm trên tuyến Goong (cập nhật mỗi lần render).
  const onRouteRef = useRef(false);

  // Số lần GPS liên tiếp bị lệch khỏi tuyến, và lần tính lại đường vì lệch tuyến gần nhất.
  const offRouteCount = useRef(0);
  const lastOffRouteReroute = useRef(0);

  // Địa điểm đã tự căn bản đồ theo toàn tuyến.
  const fittedItemRef = useRef<number | null>(null);

  // Phản hồi next-route trỏ tới điểm khác frontend: đã tải lại tiến độ một lần cho itemId này.
  const resyncedItemRef = useRef<number | null>(null);

  // Số thứ tự request tuyến cây xăng / danh sách cây xăng: bỏ phản hồi đến muộn.
  const detourSequence = useRef(0);
  const gasSequence = useRef(0);

  // Tải lại lịch trình + tiến độ (dùng khi lệch phiên bản).
  const [reloadKey, setReloadKey] = useState(0);

  // Sau lỗi next-route: chờ tới `until` mới gọi lại (429 theo Retry-After, lỗi mạng/máy chủ tăng dần).
  const routeBackoff = useRef<{ until: number; failures: number }>({ until: 0, failures: 0 });
  const backoffTimer = useRef<number | null>(null);

  // Lỗi 4xx (trừ 408, 429) cho chặng + phương tiện này: ngừng tự gọi lại tới khi người dùng thao tác.
  const routeHalt = useRef<{ itemId: number; vehicle: GoongVehicle } | null>(null);

  // Đã có tuyến chính của chặng hiện tại: khi lệch tuyến, chỉ hiệu ứng "chệch tuyến" được tính lại.
  const mainRouteReadyRef = useRef(false);

  // Mốc thời gian của điểm GPS gần nhất đã được đếm là lệch tuyến.
  const lastOffRouteFixRef = useRef<number | null>(null);

  // ====================================================
  // NGÀY ĐANG XEM VÀ CÁC ĐỊA ĐIỂM
  // ====================================================

  const currentDay = overview?.days.find((entry) => entry.dayNumber === dayNumber);

  const currentProgressDay = progress?.days.find((entry) => entry.dayNumber === dayNumber);

  // Lịch trình (active) và tiến độ phải thuộc cùng một phiên bản lịch trình.
  // Chỉ coi là lệch khi cả hai đều có itineraryId hợp lệ và khác nhau.
  const versionMismatch = Boolean(
    overview &&
    progress &&
    typeof overview.itineraryId === 'number' &&
    typeof progress.itineraryId === 'number' &&
    overview.itineraryId > 0 &&
    progress.itineraryId > 0 &&
    overview.itineraryId !== progress.itineraryId,
  );

  const dayStatus = currentProgressDay?.status ?? 'NOT_STARTED';

  const stops = useMemo(
    () => [...(currentDay?.activities ?? [])].sort((a, b) => a.itemOrder - b.itemOrder),
    [currentDay],
  );

  const statuses = useMemo(
    () => new Map((currentProgressDay?.activities ?? []).map((item) => [item.itemId, item.status])),
    [currentProgressDay],
  );

  const statusOf = (itemId: number) => statuses.get(itemId) ?? 'PENDING';

  const pendingStop = stops.find((item) => statusOf(item.itemId) === 'PENDING') ?? null;

  const completedCount = stops.filter((item) => statusOf(item.itemId) !== 'PENDING').length;

  const completedPercent = stops.length ? Math.round((100 * completedCount) / stops.length) : 100;

  const allHandled = completedCount === stops.length;

  // Chặng đang "đứng lại" sau khi bấm "Đã đến", chờ bấm "Tiếp tục" mới sang chặng kế tiếp.
  const arrivedStop = arrivedStopId
    ? (stops.find((item) => item.itemId === arrivedStopId) ?? null)
    : null;

  // Chặng đang hiển thị thông tin chính: ưu tiên chặng vừa đến (nếu đang đứng lại ở đó).
  const displayStop = arrivedStop ?? pendingStop;

  // Chặng đã qua (đã đến/bỏ qua) mà người dùng bấm xem lại trong "Lộ trình trong ngày".
  const previewedPastStop =
    previewStopId !== null && previewStopId !== displayStop?.itemId
      ? (stops.find(
          (item) => item.itemId === previewStopId && statusOf(item.itemId) !== 'PENDING',
        ) ?? null)
      : null;

  const nextItemId = pendingStop?.itemId ?? null;

  const latestNextItemRef = useRef(nextItemId);
  latestNextItemRef.current = nextItemId;

  // ====================================================
  // TỌA ĐỘ HIỂN THỊ TRÊN BẢN ĐỒ
  // ====================================================

  const mapPoints = useMemo<MapPoint[]>(
    () =>
      stops.filter(hasCoordinates).map((item) => ({
        id: String(item.itemId),
        coordinate: [item.latitude, item.longitude],
        label: String(item.itemOrder),
        title: item.placeName,
      })),
    [stops],
  );

  const visitedIds = useMemo(
    () =>
      stops
        .filter((item) => statusOf(item.itemId) !== 'PENDING')
        .map((item) => String(item.itemId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stops, statuses],
  );

  // ====================================================
  // LẤY LỊCH TRÌNH VÀ TIẾN ĐỘ THẬT
  // ====================================================

  useEffect(() => {
    mountedRef.current = true;

    if (!validIds) {
      setLoading(false);
      setLoadError('Thiếu mã kế hoạch hoặc số ngày hợp lệ.');

      return () => {
        mountedRef.current = false;
      };
    }

    let cancelled = false;

    setLoading(true);
    setLoadError(null);

    Promise.all([tripFlowApi.overview(planId), tripFlowApi.tripProgress(planId)])
      .then(([data, tracking]) => {
        if (cancelled) return;

        setOverview(data);
        setProgress(tracking);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(errorMessage(error));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      mountedRef.current = false;
      routeSequence.current += 1;
    };
  }, [validIds, planId, dayNumber, reloadKey]);

  // ====================================================
  // THEO DÕI GPS HIỆN TẠI
  // ====================================================

  // Đọc cài đặt Dịch vụ định vị GPS từ Cài đặt ứng dụng (nối thật giữa SettingsPage và Live Map).
  const appSettings = useClientSettings();

  // Hook đã lọc vị trí sai số lớn, vị trí nhảy bất thường và vị trí ngoài Việt Nam.
  const tracker = useGpsTracker(
    dayStatus === 'IN_PROGRESS' && appSettings.locationEnabled && !versionMismatch,
  );

  const fix = tracker.fix;

  const fixRef = useRef(fix);
  fixRef.current = fix;

  const myLocation: Coordinate | null = fix?.coordinate ?? null;

  const gpsMessage =
    !appSettings.locationEnabled && !tracker.manual
      ? 'Dịch vụ định vị GPS đang tắt trong Cài đặt'
      : tracker.message;

  // ====================================================
  // THỬ LẤY LẠI GPS
  // ====================================================

  /** Người dùng tự thao tác (chọn vị trí, đổi phương tiện, thử lại...): bỏ trạng thái ngừng tự gọi lại. */
  const clearRouteHalt = () => {
    routeHalt.current = null;
  };

  /** Nút "Thử lại" ở phần tuyến đường. Vẫn tôn trọng thời gian chờ khi máy chủ đang giới hạn. */
  const retryRoute = () => {
    clearRouteHalt();

    const waitMs = routeBackoff.current.until - Date.now();

    if (waitMs > 0) {
      showNotice(`Máy chủ đang giới hạn, sẽ tự thử lại sau ${Math.ceil(waitMs / 1000)} giây.`);
      return;
    }

    lastRouteRequest.current = null;
    setRerouteVersion((value) => value + 1);
  };

  const enableGpsSetting = () => {
    clearRouteHalt();
    updateClientSetting('locationEnabled', true);
    setPicking(false);
    lastRouteRequest.current = null;
    showNotice('Đã bật dịch vụ định vị GPS. Đang lấy vị trí...');
  };

  const retryGps = () => {
    if (!appSettings.locationEnabled) {
      showNotice('Dịch vụ định vị GPS đang tắt trong Cài đặt. Hãy bật lại để lấy vị trí.');
      return;
    }

    setPicking(false);
    clearRouteHalt();

    // Có vị trí mới thì tính lại đường ngay.
    lastRouteRequest.current = null;

    tracker.retry();
  };

  // ====================================================
  // GỌI GOONG DIRECTIONS
  // ====================================================

  /**
   * Tính lại tuyến khi:
   * - Đổi địa điểm tiếp theo.
   * - Đổi phương tiện.
   * - Người dùng nhấn tính lại đường.
   * - GPS thay đổi sau khoảng thời gian giới hạn.
   */
  useEffect(() => {
    if (
      !validIds ||
      versionMismatch ||
      dayStatus !== 'IN_PROGRESS' ||
      !pendingStop ||
      !myLocation
    ) {
      routeSequence.current += 1;

      setRoute(null);
      setRouteError(null);
      setRouteLoading(false);

      lastRouteRequest.current = null;
      return;
    }

    const now = Date.now();

    // Đang rẽ tạm cây xăng: khóa tự tính lại tuyến chính để không ghi đè tuyến cây xăng.
    if (detourStop) {
      return;
    }

    // Lỗi 4xx trước đó cho đúng chặng + phương tiện này: chờ người dùng thao tác.
    const halt = routeHalt.current;

    if (halt) {
      if (halt.itemId === pendingStop.itemId && halt.vehicle === vehicle) {
        return;
      }

      routeHalt.current = null;
    }

    // Đang trong thời gian chờ sau lỗi 429 / lỗi mạng: hẹn giờ bên dưới sẽ tự gọi lại.
    if (now < routeBackoff.current.until) {
      return;
    }

    const last = lastRouteRequest.current;

    const sameTarget = last?.itemId === pendingStop.itemId && last.vehicle === vehicle;

    if (sameTarget && last) {
      // Đã có tuyến cho chặng này: đi đúng thì không cần hỏi lại; đi chệch thì chỉ
      // hiệu ứng "chệch tuyến" bên dưới tính lại (đã chống nhiễu GPS và giới hạn tần suất).
      // Bên dưới chỉ còn trường hợp chưa có tuyến (ví dụ lần trước lỗi).
      if (onRouteRef.current || mainRouteReadyRef.current) {
        return;
      }

      const moved = distanceMeters(
        {
          latitude: last.location[0],
          longitude: last.location[1],
        },
        {
          latitude: myLocation[0],
          longitude: myLocation[1],
        },
      );

      const elapsed = now - last.time;

      // Không gọi Goong quá thường xuyên.
      if (elapsed < 12_000 || (moved < 80 && elapsed < 45_000)) {
        return;
      }
    }

    lastRouteRequest.current = {
      itemId: pendingStop.itemId,
      location: myLocation,
      vehicle,
      time: now,
    };

    const requestId = ++routeSequence.current;

    setRouteLoading(true);
    setRouteError(null);

    tripFlowApi
      .nextTripRoute(
        planId,
        dayNumber,
        myLocation[0],
        myLocation[1],
        vehicle,
        fixRef.current?.accuracy,
      )
      .then((response) => {
        if (!mountedRef.current || routeSequence.current !== requestId) {
          return;
        }

        // Backend chỉ đường tới điểm khác với điểm frontend đang chờ:
        // lần đầu thì tải lại tiến độ cho khớp, nếu vẫn lệch thì báo lỗi thay vì im lặng.
        if (latestNextItemRef.current !== response.itemId) {
          setRoute(null);

          if (resyncedItemRef.current === response.itemId) {
            routeHalt.current = { itemId: pendingStop.itemId, vehicle };
            setRouteError(
              `Máy chủ đang chỉ đường tới "${response.placeName}", khác với điểm tiếp theo trên màn hình. Hãy tải lại trang hoặc kiểm tra lại lịch trình.`,
            );
            return;
          }

          resyncedItemRef.current = response.itemId;
          lastRouteRequest.current = null;

          tripFlowApi
            .tripProgress(planId)
            .then((tracking) => {
              if (!mountedRef.current) return;

              setProgress(tracking);
              setRerouteVersion((value) => value + 1);
            })
            .catch((error: unknown) => {
              if (mountedRef.current) setRouteError(errorMessage(error));
            });

          return;
        }

        resyncedItemRef.current = null;
        routeBackoff.current = { until: 0, failures: 0 };
        routeHalt.current = null;

        setRoute(response);
        setSelectedRouteIndex(0);

        const fastest = Math.min(
          response.route.durationSeconds,
          ...(response.route.alternatives ?? []).map((item) => item.durationSeconds),
        );
        setVehicleEta((current) => ({
          ...current,
          [vehicle]: { itemId: response.itemId, seconds: fastest },
        }));

      })
      .catch((error: unknown) => {
        if (!mountedRef.current || routeSequence.current !== requestId) {
          return;
        }

        const status = error instanceof ClientApiError ? error.status : 0;
        const failures = routeBackoff.current.failures + 1;
        let message = errorMessage(error);

        if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
          // Lỗi do yêu cầu (400, 403, 404...): gọi lại cũng vậy, đợi người dùng thao tác.
          routeHalt.current = { itemId: pendingStop.itemId, vehicle };
        } else {
          // 429: chờ theo Retry-After nếu đọc được; lỗi mạng / 5xx / 408: chờ tăng dần, tối đa 2 phút.
          const fallbackMs = Math.min(
            120_000,
            (status === 429 ? 15_000 : 12_000) * 2 ** (failures - 1),
          );
          const retryAfterMs = error instanceof ClientApiError ? error.retryAfterMs : null;
          const waitMs = status === 429 && retryAfterMs !== null ? retryAfterMs : fallbackMs;

          routeBackoff.current = { until: Date.now() + waitMs, failures };

          if (backoffTimer.current !== null) window.clearTimeout(backoffTimer.current);

          backoffTimer.current = window.setTimeout(() => {
            backoffTimer.current = null;

            if (!mountedRef.current) return;

            lastRouteRequest.current = null;
            setRerouteVersion((value) => value + 1);
          }, waitMs + 50);

          if (status === 429) {
            message = `Máy chủ đang giới hạn số lần chỉ đường. Tự thử lại sau ${Math.ceil(waitMs / 1000)} giây.`;
          }
        }

        setRouteError(message);

        // Giữ tuyến đang vẽ nếu vẫn đúng chặng và phương tiện, để người dùng không mất đường khi lỗi tạm thời.
        setRoute((current) =>
          current && current.itemId === pendingStop.itemId && current.vehicle === vehicle
            ? current
            : null,
        );
      })
      .finally(() => {
        if (mountedRef.current && routeSequence.current === requestId) {
          setRouteLoading(false);
        }
      });
  }, [
    validIds,
    versionMismatch,
    planId,
    dayNumber,
    dayStatus,
    pendingStop,
    myLocation,
    vehicle,
    rerouteVersion,
    detourStop,
  ]);

  // ====================================================
  // GIẢI MÃ TUYẾN GOONG CHO MAPLIBRE
  // ====================================================

  const routeForStop = route && route.itemId === nextItemId ? route : null;

  mainRouteReadyRef.current = Boolean(routeForStop && routeForStop.vehicle === vehicle);

  // Tuyến chính + các tuyến thay thế Goong trả về cho chặng hiện tại (next-route).
  const allMainRoutes = useMemo<GoongRoute[]>(
    () => (routeForStop ? [routeForStop.route, ...(routeForStop.route.alternatives ?? [])] : []),
    [routeForStop],
  );
  const selectedMainRoute = allMainRoutes[selectedRouteIndex] ?? routeForStop?.route ?? null;

  // Tuyến đang dẫn: tuyến tới cây xăng khi ghé tạm, ngược lại là tuyến tới điểm dừng hiện tại.
  const activeRoute: GoongRoute | null =
    detourStop && detourRoute ? detourRoute : selectedMainRoute;

  const routeCoordinates = useMemo(() => {
    const result = decodePolyline(activeRoute?.polyline ?? '');

    return result.length > 1 ? result : null;
  }, [activeRoute]);

  const gasPoints = useMemo<MapPoint[]>(() => {
    const toPoint = (station: NearbyPlace): MapPoint => ({
      id: `gas:${station.placeId}`,
      coordinate: [station.latitude, station.longitude],
      label: '⛽',
      title: station.name,
    });

    if (detourStop) return [toPoint(detourStop)];

    return showGasPanel ? gasStations.map(toPoint) : [];
  }, [detourStop, gasStations, showGasPanel]);

  const displayPoints = useMemo(() => [...mapPoints, ...gasPoints], [mapPoints, gasPoints]);

  // Hiển thị đồng thời các tuyến thay thế + nhãn thời gian trên bản đồ giống Google Maps.
  // Ẩn nhãn khi đang bám theo camera ở chế độ dẫn đường (trừ lúc mở bảng chọn tuyến) hoặc đang rẽ cây xăng.
  const routeOptionOverlays = useMemo<RouteOptionOverlay[]>(() => {
    if (detourStop || allMainRoutes.length < 2) return [];
    if (navMode && following && !showRoutesPanel) return [];

    const primaryDuration = allMainRoutes[0]?.durationSeconds ?? 0;
    const overlays: RouteOptionOverlay[] = [];

    allMainRoutes.forEach((item, idx) => {
      const coords = decodePolyline(item.polyline ?? '');

      if (coords.length < 2) return;

      const diffMin = Math.round((item.durationSeconds - primaryDuration) / 60);
      const diffLabel =
        idx > 0 && diffMin > 0
          ? `+${diffMin}p`
          : idx > 0 && diffMin < 0
            ? `${diffMin}p`
            : undefined;

      overlays.push({
        index: idx,
        coordinates: coords,
        durationLabel: item.durationText || formatSeconds(item.durationSeconds),
        distanceLabel: item.distanceText || formatMeters(item.distanceMeters),
        diffLabel,
        selected: idx === selectedRouteIndex,
      });
    });

    return overlays;
  }, [allMainRoutes, detourStop, following, navMode, selectedRouteIndex, showRoutesPanel]);

  // Mở danh sách cây xăng quanh bạn: phóng to khung hình gom vừa vị trí hiện tại + các cây xăng.
  useEffect(() => {
    if (!showGasPanel || gasStations.length === 0) return;

    const targets: Coordinate[] = gasStations.map((s) => [s.latitude, s.longitude]);
    const origin = fixRef.current?.coordinate;

    if (origin) targets.push(origin);

    setFollowing(false);

    const timer = window.setTimeout(() => {
      mapRef.current?.fitPoints(targets);
    }, 120);

    return () => window.clearTimeout(timer);
  }, [showGasPanel, gasStations]);

  // Xem toàn tuyến một lần cho mỗi địa điểm. Không căn lại ở mỗi lần tính lại đường,
  // và không làm khi đang bám theo vị trí (camera đã đi theo người dùng).
  useEffect(() => {
    if (!routeCoordinates || nextItemId === null) {
      return;
    }

    if (fittedItemRef.current === nextItemId) {
      return;
    }

    fittedItemRef.current = nextItemId;

    if (!following) {
      mapRef.current?.fitRoute();
    }
  }, [routeCoordinates, nextItemId, following]);

  // ====================================================
  // DẪN ĐƯỜNG: BÁM TUYẾN, CHỈ DẪN, CÒN BAO XA
  // ====================================================

  const routeSteps = useMemo(() => activeRoute?.steps ?? [], [activeRoute]);

  const routeIndex = useMemo(
    () => (routeCoordinates ? buildRouteIndex(routeCoordinates) : null),
    [routeCoordinates],
  );

  // Mỗi bước rẽ nằm cách đầu tuyến bao nhiêu mét.
  const stepOffsets = useMemo(
    () => (routeIndex && routeSteps.length > 0 ? stepPositions(routeIndex, routeSteps) : []),
    [routeIndex, routeSteps],
  );

  // Chiếu vị trí lên tuyến (như "snap to route" của Google Maps).
  const snap = useMemo(
    () => (routeIndex && myLocation ? snapToRoute(routeIndex, myLocation) : null),
    [routeIndex, myLocation],
  );

  // GPS lệch tuyến nhỏ hơn mức này (theo sai số GPS) vẫn coi là đang đi đúng đường.
  const onRouteLimit = Math.min(120, Math.max(35, (fix?.accuracy ?? 0) * 1.2));

  const onRoute = Boolean(snap && snap.distanceFromRoute <= onRouteLimit);

  onRouteRef.current = onRoute;

  // Chấm xanh nằm trên đường khi đang đi đúng tuyến, thay vì rung quanh đường.
  const displayLocation: Coordinate | null = snap && onRoute ? snap.coordinate : myLocation;

  const routeProgress = useMemo(
    () =>
      snap && onRoute
        ? {
            segmentIndex: snap.segmentIndex,
            point: snap.coordinate,
          }
        : null,
    [snap, onRoute],
  );

  // Quãng đường và thời gian còn lại, cập nhật liên tục theo vị trí.
  const remaining = useMemo(() => {
    if (!activeRoute) return null;

    const { distanceMeters: totalMeters, durationSeconds } = activeRoute;

    if (snap && onRoute && routeIndex && routeIndex.total > 0) {
      const left = Math.max(0, 1 - snap.along / routeIndex.total);

      return {
        meters: totalMeters * left,
        seconds: durationSeconds * left,
      };
    }

    return {
      meters: totalMeters,
      seconds: durationSeconds,
    };
  }, [activeRoute, snap, onRoute, routeIndex]);

  // Đã đến gần địa điểm (bán kính theo sai số GPS). Chỉ gợi ý;
  // việc xác nhận "Đã đến" vẫn do Traveller bấm.
  const destination: Coordinate | null =
    pendingStop && hasCoordinates(pendingStop)
      ? [pendingStop.latitude, pendingStop.longitude]
      : null;

  const arrived = Boolean(
    !detourStop &&
    dayStatus === 'IN_PROGRESS' &&
    myLocation &&
    destination &&
    distanceBetween(myLocation, destination) <= arrivalRadius(fix?.accuracy),
  );

  // Đang rẽ cây xăng và đã tới gần cây xăng: gợi ý "Tiếp tục đi" về tuyến chính.
  const detourArrived = Boolean(
    detourStop &&
    dayStatus === 'IN_PROGRESS' &&
    myLocation &&
    distanceBetween(myLocation, [detourStop.latitude, detourStop.longitude]) <= 60,
  );

  // Chỉ dẫn lớn ở đầu bản đồ: "Sau 200 m — Rẽ phải vào ...". `speech` là câu đọc bằng giọng nói.
  const guidance = useMemo(() => {
    if (!pendingStop || dayStatus !== 'IN_PROGRESS') {
      return null;
    }

    if (detourStop && detourArrived) {
      return {
        icon: 'local_gas_station',
        title: 'Bạn đã tới cây xăng',
        text: detourStop.name,
        speech: `Bạn đã tới cây xăng ${detourStop.name}`,
      };
    }

    if (arrived) {
      return {
        icon: 'flag',
        title: 'Bạn đã đến nơi',
        text: pendingStop.placeName,
        speech: `Bạn đã đến ${pendingStop.placeName}`,
      };
    }

    if (!activeRoute) return null;

    const destinationName = detourStop ? `cây xăng ${detourStop.name}` : pendingStop.placeName;

    // Đã chệch tuyến, đang chờ tuyến mới.
    if (snap && !onRoute) {
      return {
        icon: 'alt_route',
        title: 'Bạn đã chệch tuyến',
        text: routeLoading || detourLoading ? 'Đang tính lại đường...' : 'Đang chờ tuyến đường mới',
        speech: 'Bạn đã chệch tuyến, đang tính lại đường',
      };
    }

    if (routeSteps.length === 0) return null;

    if (snap && onRoute) {
      const next = upcomingStep(routeSteps, stepOffsets, snap.along);

      if (next) {
        return {
          icon: maneuverIcon(next.step.maneuver),
          title: `Sau ${formatMeters(next.distance)}`,
          text: next.step.instruction,
          speech: `Trong ${formatMeters(next.distance)}, ${next.step.instruction}`,
        };
      }

      // Chặng cuối: đi thẳng tới điểm đến.
      return {
        icon: 'straight',
        title: remaining ? `Còn ${formatMeters(remaining.meters)}` : 'Đi thẳng',
        text: `Đi tới ${destinationName}`,
        speech: `Đi thẳng tới ${destinationName}`,
      };
    }

    // Chưa bám được tuyến: hiện chỉ dẫn đầu tiên.
    const first = routeSteps[0];

    return {
      icon: maneuverIcon(first.maneuver),
      title: formatMeters(first.distanceMeters),
      text: first.instruction,
      speech: `Trong ${formatMeters(first.distanceMeters)}, ${first.instruction}`,
    };
  }, [
    pendingStop,
    dayStatus,
    arrived,
    detourStop,
    detourArrived,
    detourLoading,
    activeRoute,
    routeSteps,
    stepOffsets,
    snap,
    onRoute,
    remaining,
    routeLoading,
  ]);

  // ====================================================
  // RẼ TẠM CÂY XĂNG (DETOUR) VÀ ĐỔI TUYẾN THAY THẾ
  // ====================================================

  /** Tính tuyến từ vị trí hiện tại tới cây xăng; `refit` = căn bản đồ vừa tuyến và tạm dừng bám camera. */
  const fetchDetourRoute = async (
    origin: Coordinate,
    station: NearbyPlace,
    mode: GoongVehicle,
    refit: boolean,
  ) => {
    const requestId = ++detourSequence.current;

    setDetourLoading(true);

    try {
      const result = await mapsApi.directions({
        fromLat: origin[0],
        fromLng: origin[1],
        toLat: station.latitude,
        toLng: station.longitude,
        vehicle: mode,
      });

      // Đã về tuyến chính, sang chặng khác hoặc có request mới hơn: bỏ phản hồi này.
      if (!mountedRef.current || detourSequence.current !== requestId) return;

      setDetourStop(station);
      setDetourRoute(result);
      setShowGasPanel(false);
      setShowRoutesPanel(false);
      lastSpokenRef.current = null;

      if (refit) {
        setFollowing(false);
        window.setTimeout(() => mapRef.current?.fitRoute(), 180);
      }
    } catch (error) {
      if (mountedRef.current && detourSequence.current === requestId) {
        showNotice(errorMessage(error));
      }
    } finally {
      if (mountedRef.current && detourSequence.current === requestId) {
        setDetourLoading(false);
      }
    }
  };

  /** Mở/đóng danh sách cây xăng gần; dùng lại danh sách đã tải (cache) để mở tức thì. */
  const searchNearbyGas = async () => {
    if (showGasPanel) {
      setShowGasPanel(false);
      return;
    }

    setShowRoutesPanel(false);
    setShowGasPanel(true);

    if (gasStations.length > 0) {
      setGasError(null);
      return;
    }

    const origin = fixRef.current?.coordinate;

    if (!origin) {
      setGasError('Chưa có vị trí GPS để tìm cây xăng gần bạn.');
      return;
    }

    const gasRequestId = ++gasSequence.current;

    setGasLoading(true);
    setGasError(null);

    try {
      const found = await mapsApi.nearby({
        lat: origin[0],
        lng: origin[1],
        keyword: 'cây xăng',
        radius: 5,
      });

      if (!mountedRef.current || gasSequence.current !== gasRequestId) return;

      setGasStations(found);

      if (found.length === 0) {
        setGasError('Không tìm thấy cây xăng nào trong bán kính 5 km.');
      }
    } catch (error) {
      if (mountedRef.current && gasSequence.current === gasRequestId) {
        setGasError(errorMessage(error));
      }
    } finally {
      if (mountedRef.current && gasSequence.current === gasRequestId) {
        setGasLoading(false);
      }
    }
  };

  const selectGasStation = (station: NearbyPlace) => {
    const origin = fixRef.current?.coordinate;

    if (!origin) {
      showNotice('Chưa có vị trí GPS để chỉ đường tới cây xăng.');
      return;
    }

    void fetchDetourRoute(origin, station, vehicle, true);
  };

  /** Bỏ rẽ tạm: quay lại dẫn đường tới điểm dừng hiện tại, tự căn lại toàn tuyến và mở lại tự tính tuyến (next-route). */
  const returnToMainRoute = () => {
    // Hủy mọi request cây xăng đang chờ để phản hồi muộn không kéo lại chế độ rẽ tạm.
    detourSequence.current += 1;
    gasSequence.current += 1;
    setDetourLoading(false);
    setGasLoading(false);

    clearRouteHalt();

    setDetourStop(null);
    setDetourRoute(null);
    setShowGasPanel(false);
    setGasStations([]);
    setPreviewStopId(null);
    lastSpokenRef.current = null;
    lastRouteRequest.current = null;
    fittedItemRef.current = null;
    setRerouteVersion((value) => value + 1);

    if (navMode) {
      setFollowing(true);
    } else {
      // Căn bản đồ vừa khít vị trí của bạn + toàn bộ tuyến chính sau khi thoát rẽ cây xăng
      window.setTimeout(() => mapRef.current?.fitRoute(), 180);
    }
  };

  const chooseAlternativeRoute = (index: number) => {
    setSelectedRouteIndex(index);
    setShowRoutesPanel(false);
    lastSpokenRef.current = null;
    setFollowing(false);
    window.setTimeout(() => mapRef.current?.fitRoute(), 150);
  };

  const toggleRoutesPanel = () => {
    setShowGasPanel(false);
    setShowRoutesPanel((open) => {
      if (!open && navMode) {
        setFollowing(false);
        window.setTimeout(() => mapRef.current?.fitRoute(), 150);
      }

      return !open;
    });
  };

  // Đổi phương tiện khi đang rẽ cây xăng: tính lại tuyến tới cây xăng
  // (tuyến chính bị khóa nên không tự tính lại).
  useEffect(() => {
    if (detourStop && fixRef.current) {
      void fetchDetourRoute(fixRef.current.coordinate, detourStop, vehicle, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicle]);

  // Sang điểm dừng tiếp theo (hoặc hết điểm): bỏ rẽ tạm, trả tuyến thay thế về 0, bỏ xem trước và xóa cache cây xăng.
  useEffect(() => {
    detourSequence.current += 1;
    gasSequence.current += 1;
    setDetourLoading(false);
    setGasLoading(false);

    setSelectedRouteIndex(0);
    setShowRoutesPanel(false);
    setPreviewStopId(null);
    setDetourStop(null);
    setDetourRoute(null);
    setGasStations([]);
    setGasError(null);
    setShowGasPanel(false);
    lastSpokenRef.current = null;
  }, [nextItemId]);

  // Đổi lớp bản đồ (vệ tinh) làm bản đồ dựng lại: căn lại khung nhìn nếu đang không bám theo.
  useEffect(() => {
    if (!satelliteMountedRef.current) {
      satelliteMountedRef.current = true;
      return;
    }

    const timer = window.setTimeout(() => {
      if (following) return;

      if (routeCoordinates) {
        mapRef.current?.fitRoute();
      } else {
        mapRef.current?.fitAll();
      }
    }, 500);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [satellite]);

  // Giọng đọc chỉ đường song ngữ VI/EN (theo tuyến đang dẫn: tuyến tới điểm dừng hoặc tới cây xăng).
  useEffect(() => {
    if (!navMode || !voiceEnabled || dayStatus !== 'IN_PROGRESS' || !guidance || !pendingStop) {
      return;
    }

    const stopKey = detourStop ? `gas:${detourStop.placeId}` : `stop:${pendingStop.itemId}`;
    const key = `${lang}:${stopKey}:${selectedRouteIndex}:${guidance.icon}:${guidance.text}`;

    if (lastSpokenRef.current === key) return;

    lastSpokenRef.current = key;

    // Vừa chuyển sang chặng mới (điểm dừng kế tiếp): đọc thông báo chuyển chặng.
    const newLeg =
      legAnnouncedRef.current !== null && legAnnouncedRef.current !== stopKey && !detourStop;

    legAnnouncedRef.current = stopKey;

    speakNavigation(
      newLeg ? `Tiếp tục đi tới ${pendingStop.placeName}. ${guidance.speech}` : guidance.speech,
      lang,
    );
  }, [
    navMode,
    voiceEnabled,
    dayStatus,
    guidance,
    pendingStop,
    detourStop,
    selectedRouteIndex,
    lang,
  ]);

  // Tắt loa / thoát dẫn đường / rời trang thì dừng đọc ngay.
  useEffect(() => {
    if (!navMode || !voiceEnabled) {
      stopWebSpeech();
      lastSpokenRef.current = null;
    }
  }, [navMode, voiceEnabled]);

  useEffect(() => () => stopWebSpeech(), []);

  // Rời trang: hủy hẹn giờ tự gọi lại next-route.
  useEffect(
    () => () => {
      if (backoffTimer.current !== null) window.clearTimeout(backoffTimer.current);
    },
    [],
  );

  // ====================================================
  // CHỆCH TUYẾN: TỰ TÍNH LẠI ĐƯỜNG
  // ====================================================

  useEffect(() => {
    if (!snap || !activeRoute || !fix || dayStatus !== 'IN_PROGRESS') {
      offRouteCount.current = 0;
      return;
    }

    if (onRoute) {
      offRouteCount.current = 0;
      return;
    }

    // Cần hai điểm GPS mới liên tiếp cùng lệch để không tính lại vì một điểm GPS nhiễu.
    // Hiệu ứng này còn chạy lại khi trạng thái tải đổi, nên chỉ đếm khi có điểm GPS mới.
    if (lastOffRouteFixRef.current !== fix.timestamp) {
      lastOffRouteFixRef.current = fix.timestamp;
      offRouteCount.current += 1;
    }

    if (offRouteCount.current < 2 || routeLoading || detourLoading) {
      return;
    }

    const now = Date.now();

    // Không hỏi Goong dồn dập khi đang đi vòng.
    if (now - lastOffRouteReroute.current < 8_000) {
      return;
    }

    lastOffRouteReroute.current = now;
    offRouteCount.current = 0;

    // Đang rẽ cây xăng: tính lại tuyến tới cây xăng (tuyến chính đang bị khóa).
    if (detourStop) {
      void fetchDetourRoute(fix.coordinate, detourStop, vehicle, false);
      return;
    }

    lastRouteRequest.current = null;

    setRerouteVersion((value) => value + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap, onRoute, activeRoute, fix, dayStatus, routeLoading, detourLoading]);

  // ====================================================
  // BẮT ĐẦU NGÀY
  // ====================================================

  const startDay = async () => {
    if (!validIds || busy) return;

    setBusy(true);

    try {
      const result = await tripFlowApi.startTripDay(planId, dayNumber);

      setProgress(result);

      showNotice(`Đã bắt đầu Ngày ${dayNumber}. Đang lấy vị trí GPS...`);
    } catch (error) {
      showNotice(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  // ====================================================
  // HOÀN THÀNH HOẶC BỎ QUA ĐỊA ĐIỂM
  // ====================================================

  const updateStop = async (status: 'COMPLETED' | 'SKIPPED') => {
    if (!pendingStop || busy) return;

    setDialog(null);
    setBusy(true);

    try {
      const updated = await tripFlowApi.updateTripActivity(
        planId,
        dayNumber,
        pendingStop.itemId,
        status,
      );

      setProgress(updated);
      setRoute(null);

      lastRouteRequest.current = null;

      if (status === 'COMPLETED') {
        // Đứng lại ở chặng này để xem thời tiết/đánh giá, chưa nhảy sang chặng kế tiếp ngay.
        setArrivedStopId(pendingStop.itemId);
        showNotice(`Đã hoàn thành: ${pendingStop.placeName}`);
      } else {
        showNotice(`Đã bỏ qua: ${pendingStop.placeName}`);
      }
    } catch (error) {
      showNotice(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  /** Rời màn hình "đứng lại" sau khi đến — chuyển sang chặng kế tiếp (hoặc nút hoàn thành ngày). */
  const continueToNextStop = () => setArrivedStopId(null);

  // ====================================================
  // HOÀN THÀNH NGÀY
  // ====================================================

  const finishDay = async () => {
    if (busy || !allHandled) return;

    setDialog(null);
    setBusy(true);

    try {
      const updated = await tripFlowApi.completeTripDay(planId, dayNumber);

      setProgress(updated);
      setRoute(null);
      setDialog('done');
    } catch (error) {
      showNotice(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  // ====================================================
  // ĐIỀU KHIỂN BẢN ĐỒ
  // ====================================================

  const startNavigation = () => {
    setNavMode(true);
    setPanelOpen(false);
    setPicking(false);
    focusMyPosition();
  };

  const stopNavigation = () => {
    setNavMode(false);
    setFollowing(false);
    setPanelOpen(false);
  };

  const toggleSidebar = () => {
    setSidebarOpen((open) => !open);

    // Bản đồ tự resize (ResizeObserver trong TravelMap); căn lại tuyến khi không bám GPS.
    if (!following) window.setTimeout(() => mapRef.current?.fitRoute(), 320);
  };

  const focusMyPosition = () => {
    // Tắt trạng thái xem trước chặng khác và bật lại bám theo vị trí GPS hiện tại.
    setPreviewStopId(null);

    if (myLocation) {
      // Bật lại chế độ bám theo; thao tác kéo bản đồ hoặc xem trước điểm dừng trước đó đã tắt nó.
      setFollowing(true);

      mapRef.current?.focus(myLocation, 16);
    } else {
      retryGps();
    }
  };

  /**
   * Xem trước vị trí 1 điểm dừng trong ngày trên bản đồ:
   * tạm dừng bám GPS (following = false) để bản đồ không tự kéo ngược lại,
   * đồng thời hiện nút "Tiếp tục bám theo" để quay về chặng hiện tại bằng 1 chạm.
   */
  const handlePreviewStop = (stop: (typeof stops)[number]) => {
    if (!hasCoordinates(stop)) {
      showNotice('Địa điểm này chưa có tọa độ trên bản đồ.');
      return;
    }

    setFollowing(false);
    mapRef.current?.focus([stop.latitude, stop.longitude], 15);

    if (stop.itemId !== displayStop?.itemId) {
      setPreviewStopId(stop.itemId);
      const status = statusOf(stop.itemId);
      showNotice(
        status === 'PENDING'
          ? `Đang xem vị trí: ${stop.placeName} (đi sau chặng hiện tại)`
          : `Đang xem vị trí: ${stop.placeName}`,
      );
    } else {
      setPreviewStopId(null);
      showNotice(`Đang xem chặng hiện tại: ${stop.placeName}`);
    }
  };

  // ====================================================
  // TRẠNG THÁI ĐANG TẢI
  // ====================================================

  if (loading) {
    return (
      <div className="m-4 rounded-[20px] bg-white p-10 text-center text-[13px] font-semibold text-[#0891B2] md:m-6">
        Đang tải hành trình và tiến độ thực tế...
      </div>
    );
  }

  // ====================================================
  // LỖI LẤY DỮ LIỆU
  // ====================================================

  if (versionMismatch) {
    return (
      <div className="m-4 rounded-[20px] bg-white p-6 text-center md:m-6">
        <Icon name="sync_problem" className="text-[36px] text-[#DC6666]" />

        <p className="mt-3 text-[13px] font-bold text-[#17344A]">Lịch trình đã thay đổi</p>

        <p className="mt-1 text-[12px] text-[#617388]">
          Tiến độ chuyến đi đang thuộc một phiên bản lịch trình khác với phiên bản đang dùng.
          Hãy tải lại để đồng bộ trước khi tiếp tục dẫn đường.
        </p>

        <div className="mt-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="rounded-full bg-[#0E7490] px-5 py-3 text-[12px] font-bold text-white"
          >
            Tải lại
          </button>

          <button
            type="button"
            onClick={() => navigate(detailUrl)}
            className="rounded-full bg-[#F2F5F7] px-5 py-3 text-[12px] font-bold text-[#17344A]"
          >
            Về lịch trình
          </button>
        </div>
      </div>
    );
  }

  if (loadError || !currentDay || !progress) {
    return (
      <div className="m-4 rounded-[20px] bg-white p-6 text-center md:m-6">
        <Icon name="error_outline" className="text-[36px] text-[#DC6666]" />

        <p className="mt-3 text-[13px] text-[#17344A]">
          {loadError ?? 'Không tìm thấy ngày trong lịch trình.'}
        </p>

        <button
          type="button"
          onClick={() => navigate(detailUrl)}
          className="mt-4 rounded-full bg-[#0E7490] px-5 py-3 text-[12px] font-bold text-white"
        >
          Về lịch trình
        </button>
      </div>
    );
  }

  const pointCenter: Coordinate = myLocation ?? mapPoints[0]?.coordinate ?? [16.05, 106.5];

  const activeId = displayStop ? String(displayStop.itemId) : null;

  const nextPosition = pendingStop
    ? stops.findIndex((item) => item.itemId === pendingStop.itemId) + 1
    : 0;

  const isRunning = dayStatus === 'IN_PROGRESS';

  // ====================================================
  // GIAO DIỆN
  // ====================================================

  return (
    <div
      className={
        // Desktop: bản đồ chiếm trọn thân trang (dưới header), sidebar bên trái — cả khi dẫn đường.
        // Mobile: dẫn đường thì toàn màn hình; bình thường thì bản đồ trên, thông tin cuộn bên dưới.
        navMode
          ? 'fixed inset-0 z-[1000] flex bg-white md:static md:z-auto md:h-full'
          : 'flex h-full flex-col overflow-y-auto bg-white md:flex-row md:overflow-hidden'
      }
    >
      {/* ============================================== */}
      {/* BẢN ĐỒ GOONG                                   */}
      {/* ============================================== */}

      <div
        className={`relative isolate min-w-0 md:h-full md:flex-1 ${navMode ? 'h-full flex-1' : 'shrink-0'}`}
      >
        <TravelMap
          key={satellite ? 'sat' : 'map'}
          ref={mapRef}
          satellite={satellite}
          className={navMode ? 'h-full' : 'h-[45vh] md:h-full'}
          center={pointCenter}
          points={displayPoints}
          activeId={detourStop ? `gas:${detourStop.placeId}` : activeId}
          visitedIds={visitedIds}
          routeCoordinates={routeCoordinates}
          routeOptions={routeOptionOverlays}
          onSelectRouteOption={chooseAlternativeRoute}
          userLocation={displayLocation}
          userHeading={fix?.heading ?? null}
          userAccuracy={fix?.accuracy ?? null}
          followUser={following && isRunning}
          onUserInteract={() => setFollowing(false)}
          routeProgress={routeProgress}
          pickMode={picking}
          showCompass
          onPick={(coordinate) => {
            tracker.setManual(coordinate);

            setPicking(false);
            clearRouteHalt();

            lastRouteRequest.current = null;

            showNotice('Đã dùng vị trí bạn chọn trên bản đồ để chỉ đường.');
          }}
          onSelect={(id) => {
            if (id.startsWith('gas:')) {
              const station = gasStations.find((item) => item.placeId === id.slice(4));

              if (station) selectGasStation(station);

              return;
            }

            const stop = stops.find((item) => String(item.itemId) === id);

            if (stop && hasCoordinates(stop)) {
              mapRef.current?.focus([stop.latitude, stop.longitude], 15);
            }
          }}
        />

        {/* NÚT ẨN/HIỆN SIDEBAR kiểu Google Maps: tab dính mép trái bản đồ (= mép phải sidebar) */}

        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarOpen ? 'Thu gọn bảng thông tin' : 'Mở rộng bảng thông tin'}
          title={sidebarOpen ? 'Thu gọn bảng thông tin' : 'Mở rộng bảng thông tin'}
          aria-expanded={sidebarOpen}
          className="absolute top-1/2 left-0 z-[450] hidden h-12 w-[23px] -translate-y-1/2 items-center justify-center rounded-r-lg border border-l-0 border-[#DADCE0] bg-white text-[#5F6368] shadow-[2px_1px_4px_rgba(60,64,67,0.3)] transition-colors hover:bg-[#F1F3F4] hover:text-[#202124] md:flex"
        >
          <Icon name={sidebarOpen ? 'arrow_left' : 'arrow_right'} className="text-[22px]" />
        </button>

        {/* HEADER BẢN ĐỒ — chừa lề phải 56px để không che cụm nút + / − / La bàn của MapLibre */}

        <div className="absolute top-3 right-[56px] left-3 z-[400] flex items-center rounded-[19px] bg-white/95 p-2.5 shadow-md">
          <button
            type="button"
            onClick={() => navigate(detailUrl)}
            aria-label="Về chi tiết ngày"
            className="flex h-[38px] w-[38px] items-center justify-center rounded-[13px] bg-[#F2F5F7] text-[#17344A]"
          >
            <Icon name="arrow_back" className="text-[22px]" />
          </button>

          <div className="min-w-0 flex-1 px-2.5">
            <p className="text-[10px] font-extrabold text-[#0E7490]">
              {`${
                dayStatus === 'COMPLETED'
                  ? 'ĐÃ HOÀN THÀNH'
                  : isRunning
                    ? 'ĐANG DI CHUYỂN'
                    : 'CHƯA BẮT ĐẦU'
              } · NGÀY ${dayNumber}`}
            </p>

            <p className="mt-0.5 truncate text-[14px] font-extrabold text-[#17344A]">
              {currentDay.title || `Ngày ${dayNumber}`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setDialog('exit')}
            aria-label="Đóng bản đồ"
            className="flex h-[38px] w-[38px] items-center justify-center rounded-[13px] bg-[#F2F5F7] text-[#17344A]"
          >
            <Icon name="close" className="text-[22px]" />
          </button>
        </div>

        {/* CHỈ DẪN RẼ / CHỌN VỊ TRÍ — đồng bộ lề phải 56px để không che cụm nút Zoom + La bàn */}

        {picking ? (
          <div className="absolute left-3 right-[56px] top-[78px] z-[400] flex items-center gap-3 rounded-[18px] bg-[#17344A] px-3.5 py-3 text-white shadow-md">
            <Icon name="touch_app" className="text-[28px]" />

            <p className="min-w-0 flex-1 text-[13px] font-bold leading-[18px]">
              Bấm lên bản đồ để chọn vị trí của bạn
            </p>

            <button
              type="button"
              onClick={() => setPicking(false)}
              className="rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-extrabold"
            >
              Hủy
            </button>
          </div>
        ) : (
          guidance && (
            <div
              className={`absolute left-3 right-[56px] top-[78px] z-[400] flex items-center gap-3 rounded-[18px] px-3.5 py-3 text-white shadow-md ${
                arrived ? 'bg-[#0891B2]' : 'bg-[#0E7490]'
              }`}
              aria-live="polite"
            >
              <Icon name={guidance.icon} className="text-[34px]" />

              <div className="min-w-0 flex-1">
                <p className="text-[18px] font-extrabold leading-[22px]">{guidance.title}</p>

                <p className="mt-0.5 line-clamp-2 text-[12px] font-semibold leading-4 opacity-90">
                  {guidance.text}
                </p>
              </div>
            </div>
          )
        )}

        {/* CÔNG CỤ DẪN ĐƯỜNG: LỚP BẢN ĐỒ, CÂY XĂNG, ĐỔI TUYẾN, LOA, CAMERA */}

        <div
          className={`absolute right-[72px] left-3 z-[400] flex flex-col items-start gap-2 md:right-3 md:left-[72px] ${
            navMode && panelOpen ? 'bottom-[58vh] md:bottom-4' : 'bottom-4'
          }`}
        >
          {/* Thanh cam khi đang rẽ cây xăng: Đổi cây xăng (dùng cache) và Về tuyến chính */}
          {detourStop && (
            <div className="w-full max-w-[560px] rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] px-3.5 py-2.5 shadow-md">
              <p className="flex items-center gap-2 text-[12.5px] font-bold text-[#9A3412]">
                <Icon name="local_gas_station" className="text-[17px] text-[#EA580C]" />
                {detourArrived
                  ? `Đã tới ${detourStop.name} · Tiếp tục đi`
                  : `Đang dẫn đường tới cây xăng ${detourStop.name}`}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void searchNearbyGas()}
                  disabled={detourLoading}
                  className="rounded-full border border-[#FDBA74] bg-white px-3 py-1.5 text-[12px] font-bold text-[#C2410C] hover:bg-[#FFEDD5] disabled:opacity-60"
                >
                  Đổi cây xăng
                </button>
                <button
                  type="button"
                  onClick={returnToMainRoute}
                  disabled={detourLoading}
                  className="rounded-full bg-[#EA580C] px-3.5 py-1.5 text-[12px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                >
                  {pendingStop ? `Về tuyến đi ${pendingStop.placeName}` : 'Về tuyến chính'}
                </button>
              </div>
            </div>
          )}

          {/* Danh sách tuyến đường thay thế (route.route.alternatives) của chặng hiện tại */}
          {showRoutesPanel && !detourStop && allMainRoutes.length > 1 && (
            <div className="w-full max-w-[560px] rounded-2xl border border-[#CBE7EE] bg-[#F4FBFD] p-2.5 shadow-md">
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {allMainRoutes.map((option, idx) => {
                  const diffMin = Math.round(
                    (option.durationSeconds - allMainRoutes[0].durationSeconds) / 60,
                  );

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => chooseAlternativeRoute(idx)}
                      className={`w-44 shrink-0 rounded-2xl border p-3 text-left transition-colors ${
                        idx === selectedRouteIndex
                          ? 'border-[#0891B2] bg-[#E7F8FA]'
                          : 'border-[#DCEBEF] bg-white hover:bg-[#F8FBFD]'
                      }`}
                    >
                      <p className="text-[11.5px] font-bold text-[#0E7490]">
                        {idx === 0 ? 'Tuyến nhanh nhất' : `Tuyến ${idx + 1}`}
                      </p>
                      <p className="mt-0.5 text-[15px] font-extrabold text-[#13364A]">
                        {option.durationText ?? formatSeconds(option.durationSeconds)}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#5C6E7E]">
                        {option.distanceText ?? formatMeters(option.distanceMeters)}
                        {idx > 0 && diffMin !== 0
                          ? ` (${diffMin > 0 ? `+${diffMin}` : diffMin} phút)`
                          : ''}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Danh sách cây xăng gần vị trí hiện tại */}
          {showGasPanel && (
            <div className="w-full max-w-[560px] rounded-2xl border border-[#FED7AA] bg-[#FFFBF7] p-2.5 shadow-md">
              {gasLoading ? (
                <p className="px-1 text-[12.5px] text-[#72818C]">
                  Đang tìm cây xăng gần vị trí của bạn...
                </p>
              ) : gasError ? (
                <p className="px-1 text-[12.5px] text-[#B91C1C]">{gasError}</p>
              ) : (
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {gasStations.map((station) => {
                    const selected = detourStop?.placeId === station.placeId;

                    return (
                      <div
                        key={station.placeId}
                        className={`w-56 shrink-0 rounded-2xl border p-3 ${
                          selected ? 'border-[#EA580C] bg-[#FFF7ED]' : 'border-[#FED7AA] bg-white'
                        }`}
                      >
                        <p className="truncate text-[13px] font-extrabold text-[#13364A]">
                          {station.name}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[11.5px] text-[#72818C]">
                          {station.address}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[11.5px] font-bold text-[#EA580C]">
                            Cách {formatMeters(station.distanceMeters)}
                          </span>
                          {selected ? (
                            <span className="rounded-full bg-[#FFEDD5] px-2.5 py-1 text-[11.5px] font-bold text-[#C2410C]">
                              Đang chọn
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={detourLoading}
                              onClick={() => selectGasStation(station)}
                              className="rounded-full bg-[#EA580C] px-3 py-1 text-[11.5px] font-bold text-white hover:bg-[#C2410C] disabled:opacity-60"
                            >
                              {detourStop ? 'Đổi sang' : 'Rẽ qua'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSatellite((value) => !value)}
              aria-pressed={satellite}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-2 text-[12px] font-bold shadow-md transition-colors ${
                satellite ? 'bg-[#13364A] text-white' : 'bg-white text-[#334E68] hover:bg-[#F1F5F8]'
              }`}
            >
              <Icon name="layers" className="text-[16px]" />
              {satellite ? 'Bản đồ' : 'Vệ tinh'}
            </button>

            {dayStatus === 'IN_PROGRESS' && pendingStop && (
              <button
                type="button"
                onClick={() => void searchNearbyGas()}
                disabled={gasLoading || detourLoading}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-2 text-[12px] font-bold shadow-md transition-colors disabled:opacity-60 ${
                  showGasPanel || detourStop
                    ? 'bg-[#EA580C] text-white'
                    : 'bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'
                }`}
              >
                <Icon name="local_gas_station" className="text-[16px]" />
                {gasLoading ? 'Đang tìm...' : 'Cây xăng gần'}
              </button>
            )}

            {!detourStop && allMainRoutes.length > 1 && (
              <button
                type="button"
                onClick={toggleRoutesPanel}
                aria-pressed={showRoutesPanel}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-2 text-[12px] font-bold shadow-md transition-colors ${
                  showRoutesPanel
                    ? 'bg-[#0891B2] text-white'
                    : 'bg-[#E7F8FA] text-[#0E7490] hover:bg-[#D2F2F6]'
                }`}
              >
                <Icon name="alt_route" className="text-[16px]" />
                {`Đổi tuyến (${allMainRoutes.length})`}
              </button>
            )}

            {navMode && (
              <button
                type="button"
                onClick={() => setVoiceEnabled((value) => !value)}
                aria-pressed={voiceEnabled}
                title={voiceEnabled ? 'Tắt giọng đọc' : 'Bật giọng đọc'}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-2 text-[12px] font-bold shadow-md transition-colors ${
                  voiceEnabled
                    ? 'bg-[#0F6A5B] text-white'
                    : 'bg-white text-[#64748B] hover:bg-[#F1F5F8]'
                }`}
              >
                <Icon name={voiceEnabled ? 'volume_up' : 'volume_off'} className="text-[16px]" />
                {voiceEnabled ? 'Đang đọc' : 'Tắt tiếng'}
              </button>
            )}

            {!navMode && previewStopId !== null && (
              <button
                type="button"
                onClick={focusMyPosition}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0F6A5B] px-3.5 py-2 text-[12px] font-extrabold text-white shadow-md transition-all hover:bg-[#0B5448] active:scale-95"
              >
                <Icon name="my_location" className="text-[16px]" />
                Tiếp tục bám theo
              </button>
            )}

            {navMode &&
              (following ? (
                routeCoordinates && (
                  <button
                    type="button"
                    onClick={() => {
                      setFollowing(false);
                      mapRef.current?.fitRoute();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[12px] font-extrabold text-[#13364A] shadow-md ring-1 ring-black/10 hover:bg-[#F1F5F8]"
                  >
                    <Icon name="zoom_out_map" className="text-[16px]" />
                    Toàn tuyến
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={focusMyPosition}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0F6A5B] px-3.5 py-2 text-[12px] font-extrabold text-white shadow-md hover:bg-[#0B5448]"
                >
                  <Icon name="my_location" className="text-[16px]" />
                  Tiếp tục bám theo
                </button>
              ))}
          </div>
        </div>

        {/* NÚT ĐIỀU KHIỂN BẢN ĐỒ — desktop: dồn sang trái, cạnh sidebar */}

        <div
          className={`absolute right-3.5 z-[400] flex flex-col gap-2.5 md:right-auto md:left-3.5 ${
            navMode && panelOpen ? 'bottom-[58vh] md:bottom-4' : 'bottom-4'
          }`}
        >
          {navMode && (
            <>
              <button
                type="button"
                onClick={() => setPanelOpen((open) => !open)}
                aria-label={panelOpen ? 'Ẩn thanh thông tin' : 'Hiện thanh thông tin'}
                aria-pressed={panelOpen}
                className={`flex h-[47px] w-[47px] items-center justify-center rounded-[17px] shadow-md md:hidden ${
                  panelOpen ? 'bg-[#0E7490] text-white' : 'bg-white text-[#0E7490]'
                }`}
              >
                <Icon name={panelOpen ? 'close' : 'menu'} className="text-[24px]" />
              </button>

              <button
                type="button"
                onClick={stopNavigation}
                aria-label="Thoát dẫn đường"
                className="flex h-[47px] w-[47px] items-center justify-center rounded-[17px] bg-[#DC6666] text-white shadow-md"
              >
                <Icon name="logout" className="text-[22px]" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => mapRef.current?.fitRoute()}
            aria-label="Xem tuyến Goong"
            className="flex h-[47px] w-[47px] items-center justify-center rounded-[17px] bg-white text-[#0E7490] shadow-md"
          >
            <Icon name="route" className="text-[23px]" />
          </button>

          <button
            type="button"
            onClick={focusMyPosition}
            aria-label="Vị trí của tôi"
            aria-pressed={following}
            className={`flex h-[47px] w-[47px] items-center justify-center rounded-[17px] shadow-md ${
              following ? 'bg-[#0E7490] text-white' : 'bg-white text-[#0E7490]'
            }`}
          >
            <Icon name={following ? 'navigation' : 'my_location'} className="text-[24px]" />
          </button>
        </div>
      </div>

      {/* ============================================== */}
      {/* THÔNG TIN HÀNH TRÌNH                            */}
      {/* ============================================== */}

      <div
        className={`relative z-10 min-w-0 bg-white px-[17px] pb-5 pt-2.5 ${
          // Mobile: bottom sheet (dẫn đường) hoặc khối cuộn bên dưới bản đồ
          navMode
            ? panelOpen
              ? 'absolute inset-x-0 bottom-0 z-[600] max-h-[55vh] overflow-y-auto rounded-t-[27px] shadow-[0_-6px_18px_rgba(0,0,0,0.15)]'
              : 'hidden'
            : '-mt-5 rounded-t-[27px] shadow-[0_-6px_18px_rgba(0,0,0,0.08)]'
        } ${
          // Desktop: sidebar bên trái, cao hết thân trang, cuộn riêng
          // Đóng: trượt sang trái ra khỏi khung (margin âm) giống Google Maps, bản đồ giãn ra theo
          'md:static md:inset-auto md:z-10 md:order-first md:mt-0 md:block md:h-full md:max-h-none md:w-[400px] md:shrink-0 md:overflow-y-auto md:rounded-none md:border-r md:border-[#E6EEF1] md:px-5 md:pt-4 md:shadow-[6px_0_18px_rgba(8,47,73,0.06)] md:transition-[margin-left,visibility] md:duration-300 md:ease-in-out xl:w-[420px]'
        } ${sidebarOpen ? 'md:visible md:ml-0' : 'md:invisible md:-ml-[400px] xl:-ml-[420px]'}`}
      >
        <span className="mx-auto mb-3.5 block h-[5px] w-[43px] rounded-full bg-[#DBE6E8] md:hidden" />

        {/* TRẠNG THÁI TIẾN ĐỘ */}

        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-1 rounded-full bg-[#E5F7F9] px-2.5 py-1.5 text-[10px] font-extrabold text-[#0E7490]">
            <Icon
              name={dayStatus === 'COMPLETED' ? 'check_circle' : 'navigation'}
              className="text-[16px]"
            />

            {dayStatus === 'COMPLETED'
              ? 'ĐÃ HOÀN THÀNH'
              : isRunning
                ? 'ĐANG THEO DÕI'
                : 'CHƯA BẮT ĐẦU'}
          </span>

          <span className="text-[12px] font-bold text-[#75879A]">
            {completedCount}/{stops.length} địa điểm
          </span>
        </div>

        {/* THANH TIẾN ĐỘ */}

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EDF2F2]">
          <div
            className="h-full rounded-full bg-[#0891B2] transition-all"
            style={{
              width: `${completedPercent}%`,
            }}
          />
        </div>

        {/* ĐỊA ĐIỂM TIẾP THEO */}

        {displayStop ? (
          <div className="mt-4 flex items-center gap-3">
            <span
              className={`flex h-[47px] w-[47px] shrink-0 items-center justify-center rounded-2xl text-[23px] font-extrabold text-white ${
                arrivedStop ? 'bg-[#10B981]' : 'bg-[#0E7490]'
              }`}
            >
              {arrivedStop ? <Icon name="check" className="text-[26px]" /> : nextPosition}
            </span>

            <div className="min-w-0 flex-1">
              {arrivedStop && (
                <p className="text-[11px] font-extrabold text-[#0F766E]">
                  Đã đến — xem lại trước khi tiếp tục
                </p>
              )}

              <p className="line-clamp-2 text-[16px] font-extrabold leading-[21px] text-[#17344A]">
                {displayStop.placeName}
              </p>

              <p className="mt-1 flex items-center gap-1 text-[11px] text-[#75879A]">
                <Icon name="location_on" className="text-[15px]" />

                <span className="truncate">{displayStop.placeAddress || 'Chưa có địa chỉ'}</span>
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-4 rounded-2xl bg-[#E5F7F9] px-4 py-4 text-[13px] font-bold text-[#0E7490]">
            {stops.length === 0
              ? 'Ngày này không có địa điểm tham quan.'
              : 'Đã xử lý tất cả địa điểm của ngày.'}
          </p>
        )}

        {/* TRẠNG THÁI GPS */}

        <p className="mt-3 flex flex-wrap items-center gap-1 text-[11px] font-semibold text-[#526C7D]">
          <Icon
            name={tracker.searching ? 'progress_activity' : 'my_location'}
            className={`text-[17px] text-[#0E7490] ${tracker.searching ? 'animate-spin' : ''}`}
          />

          {gpsMessage}
        </p>

        {/* GIỜ THAM QUAN */}

        {displayStop && (
          <p className="mt-2 text-[11px] text-[#75879A]">
            <Icon name="schedule" className="mr-1 inline text-[15px]" />
            {`${travelTime(displayStop.startTime)} – ${travelTime(displayStop.endTime)} · giờ dự kiến`}
          </p>
        )}

        {/* ========================================== */}
        {/* THỜI TIẾT ĐIỂM TIẾP THEO                  */}
        {/* ========================================== */}

        {displayStop && (
          <div className="mt-3">
            <TodayWeatherCard placeId={displayStop.placeId} />
          </div>
        )}

        {/* ========================================== */}
        {/* TUYẾN ĐƯỜNG GOONG                          */}
        {/* ========================================== */}

        {isRunning && pendingStop && !arrivedStop && (
          <section className="mt-3 rounded-2xl border border-[#D6EDEF] bg-[#F4FBFB] px-3 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-[12px] font-extrabold text-[#0E7490]">
                <Icon name="route" className="text-[18px]" />
                Tuyến đường Goong
              </span>

              {routeLoading && (
                <span className="text-[10.5px] font-semibold text-[#617388]">Đang tính...</span>
              )}
            </div>

            {/* CHỌN PHƯƠNG TIỆN — hàng icon kiểu Google Maps, thời gian dưới mỗi icon */}

            <div role="radiogroup" aria-label="Phương tiện chỉ đường" className="mt-2.5 flex gap-1">
              {VEHICLES.map((item) => {
                const active = item.value === vehicle;
                const eta = vehicleEta[item.value];
                const known = eta && eta.itemId === pendingStop.itemId ? eta.seconds : null;

                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    title={item.label}
                    onClick={() => {
                      if (active) return;

                      setVehicle(item.value);
                      clearRouteHalt();

                      setRoute(null);
                      lastRouteRequest.current = null;
                    }}
                    className="group flex w-[72px] flex-col items-center gap-1 rounded-xl py-1"
                  >
                    <span
                      className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                        active
                          ? 'bg-[#BDEAF0] text-[#0B4F5E]'
                          : 'text-[#3C5566] group-hover:bg-[#E3F3F5]'
                      }`}
                    >
                      <Icon name={item.icon} className="text-[22px]" />
                    </span>

                    <span
                      className={`text-[11px] leading-none ${
                        active ? 'font-extrabold text-[#14364F]' : 'font-semibold text-[#557080]'
                      }`}
                    >
                      {known !== null ? shortDuration(known) : item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* KHOẢNG CÁCH VÀ THỜI GIAN */}

            {remaining ? (
              <p className="mt-2 text-[12px] font-bold text-[#14364F]">
                {`Còn ${formatMeters(remaining.meters)} · ${formatSeconds(remaining.seconds)} · thời gian dự kiến`}
              </p>
            ) : (
              <p className="mt-2 text-[11px] text-[#617388]">
                {routeLoading
                  ? 'Đang tính tuyến đường bám phố...'
                  : 'Chưa có tuyến đường. Bật GPS để tính tuyến Goong.'}
              </p>
            )}

            {routeError && (
              <div role="alert" className="mt-2 flex items-start gap-2">
                <p className="min-w-0 flex-1 text-[11px] text-red-600">{routeError}</p>

                {!routeLoading && (
                  <button
                    type="button"
                    onClick={retryRoute}
                    className="shrink-0 rounded-full bg-[#F2F5F7] px-3 py-1 text-[11px] font-bold text-[#0E7490]"
                  >
                    Thử lại
                  </button>
                )}
              </div>
            )}

            {tracker.suspicious && tracker.rejected && (
              <div
                role="alert"
                className="mt-2 rounded-xl bg-[#FFF4E5] px-3 py-2 text-[11px] leading-4 text-[#8A5300]"
              >
                <p className="font-extrabold">Vị trí GPS có vẻ không đúng</p>

                <p className="mt-0.5">
                  {`Trình duyệt báo bạn đang ở (${tracker.rejected[0].toFixed(2)}, ${tracker.rejected[1].toFixed(2)}), ngoài Việt Nam. Có thể do VPN, giả lập vị trí hoặc định vị theo IP. Hệ thống vẫn đang tiếp tục dò lại GPS.`}
                </p>
              </div>
            )}

            {fix?.lowAccuracy && !tracker.manual && (
              <p className="mt-2 text-[11px] text-[#8A5300]">
                {`GPS chưa chính xác (sai số khoảng ${Math.round(fix.accuracy)} m) nên đường đi có thể lệch. Ra chỗ thoáng hoặc dùng điện thoại để có GPS tốt hơn.`}
              </p>
            )}

            {!appSettings.locationEnabled && !tracker.manual && (
              <div
                role="alert"
                className="mt-2.5 rounded-xl border border-[#FCD34D] bg-[#FFFBEB] px-3 py-2.5 text-[11px] leading-4 text-[#92400E]"
              >
                <p className="flex items-center gap-1.5 font-extrabold">
                  <Icon name="location_off" className="text-[16px] text-[#D97706]" />
                  Dịch vụ định vị GPS đang tắt
                </p>
                <p className="mt-1">
                  Bạn đã tắt Dịch vụ định vị trong Cài đặt ứng dụng. Bật lại để tự động xác định vị
                  trí và chỉ đường.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={enableGpsSetting}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#0E7490] px-3 py-1.5 text-[11px] font-extrabold text-white transition-all hover:bg-[#0B5F77] active:scale-95"
                  >
                    <Icon name="my_location" className="text-[14px]" />
                    Bật định vị GPS
                  </button>
                  <Link
                    to={CLIENT_ROUTES.PROFILE_SETTINGS}
                    className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/40 bg-white px-3 py-1.5 text-[11px] font-bold text-[#92400E] hover:bg-[#FEF3C7]"
                  >
                    Mở Cài đặt
                  </Link>
                </div>
              </div>
            )}

            {tracker.searching && !tracker.suspicious && (
              <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#0E7490]">
                <Icon name="progress_activity" className="animate-spin text-[15px]" />
                Đang lấy vị trí chính xác để chỉ đường...
              </p>
            )}

            {/* BẮT ĐẦU / THOÁT DẪN ĐƯỜNG — chỉ bật được khi đã có vị trí GPS */}

            <button
              type="button"
              onClick={navMode ? stopNavigation : startNavigation}
              disabled={!navMode && !myLocation}
              className={`mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-[13px] font-extrabold transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                navMode
                  ? 'border border-[#F3C7C7] bg-white text-[#C24141] hover:bg-[#FDF2F2]'
                  : 'bg-[#0E7490] text-white shadow-[0_6px_14px_rgba(14,116,144,0.25)] hover:bg-[#0B5F77]'
              }`}
            >
              <Icon
                name={navMode ? 'close' : 'navigation'}
                filled={!navMode}
                className="text-[19px]"
              />
              {navMode ? 'Thoát dẫn đường' : 'Bắt đầu dẫn đường'}
            </button>
          </section>
        )}

        {/* ========================================== */}
        {/* DANH SÁCH ĐỊA ĐIỂM CỦA NGÀY                 */}
        {/* ========================================== */}

        {stops.length > 0 && (
          <div className="mt-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[#617388]">
                Lộ trình trong ngày · Bấm để xem vị trí
              </p>

              {previewStopId !== null && (
                <button
                  type="button"
                  onClick={focusMyPosition}
                  className="inline-flex cursor-pointer select-none items-center gap-1 rounded-full bg-[#E6F4F1] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0F6A5B] transition-all hover:bg-[#D1ECE6] active:scale-95"
                >
                  <Icon name="my_location" className="text-[13px]" />
                  Tiếp tục bám theo
                </button>
              )}
            </div>

            <HorizontalScrollRow>
              {stops.map((stop) => {
                const status = statusOf(stop.itemId);
                const isCurrent = displayStop?.itemId === stop.itemId;
                const isPreviewing = previewStopId === stop.itemId;

                return (
                  <button
                    key={stop.itemId}
                    type="button"
                    title={`${stop.itemOrder}. ${stop.placeName} (${travelTime(stop.startTime)})`}
                    onClick={() => handlePreviewStop(stop)}
                    aria-current={isCurrent ? 'step' : undefined}
                    aria-pressed={isPreviewing}
                    /* Hiệu ứng bấm nhún nhẹ + chặn bôi đen chữ khi bấm nhanh */
                    className={`inline-flex max-w-[210px] shrink-0 cursor-pointer select-none items-center gap-1 rounded-[13px] px-3 py-2 text-[11px] font-extrabold transition-all duration-150 active:scale-95 ${
                      isCurrent
                        ? 'bg-[#0E7490] text-white shadow-sm hover:bg-[#0B5F77]'
                        : isPreviewing
                          ? 'border border-[#0E7490] bg-[#E5F7F9] text-[#0E7490] ring-2 ring-[#0E7490]/20'
                          : status !== 'PENDING'
                            ? 'border border-transparent bg-[#E7EBED] text-[#64747D] hover:bg-[#DCE3E7]'
                            : 'border border-[#D7E3E8] bg-white text-[#17344A] hover:border-[#0E7490]/50 hover:bg-[#F0FAFB]'
                    }`}
                  >
                    <span className="shrink-0">
                      {status === 'PENDING' ? stop.itemOrder : status === 'COMPLETED' ? '✓' : '−'}
                      {' · '}
                      {travelTime(stop.startTime)}
                    </span>
                    <span className="truncate font-semibold opacity-90">· {stop.placeName}</span>
                  </button>
                );
              })}
            </HorizontalScrollRow>
          </div>
        )}

        {/* ========================================== */}
        {/* NHẬN XÉT ĐỊA ĐIỂM                         */}
        {/* ========================================== */}

        {isRunning && arrivedStop && (
          <StopReviewCard
            key={arrivedStop.itemId}
            placeId={arrivedStop.placeId}
            stopTitle={arrivedStop.placeName}
          />
        )}

        {isRunning && !arrivedStop && previewedPastStop && (
          <StopReviewCard
            key={previewedPastStop.itemId}
            placeId={previewedPastStop.placeId}
            stopTitle={previewedPastStop.placeName}
            readOnly
          />
        )}

        {/* ========================================== */}
        {/* BẮT ĐẦU NGÀY                               */}
        {/* ========================================== */}

        {dayStatus === 'NOT_STARTED' && (
          <button
            type="button"
            onClick={() => void startDay()}
            disabled={busy}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#0E7490] px-4 text-[13px] font-extrabold text-white disabled:opacity-60"
          >
            <Icon name="navigation" className="text-[20px]" />
            Bắt đầu chuyến đi — Ngày {dayNumber}
          </button>
        )}

        {/* ========================================== */}
        {/* HOÀN THÀNH / BỎ QUA ĐỊA ĐIỂM               */}
        {/* ========================================== */}

        {isRunning && pendingStop && !arrivedStop && (
          <div className="mt-3 flex gap-2.5">
            <button
              type="button"
              onClick={() => setDialog('skip')}
              disabled={busy}
              className="flex h-[51px] flex-[0.85] items-center justify-center gap-1 rounded-2xl bg-[#E5F7F9] px-2 text-[12px] font-extrabold text-[#0E7490] disabled:opacity-50"
            >
              <Icon name="skip_next" className="text-[20px]" />
              Bỏ qua
            </button>

            <button
              type="button"
              onClick={() => void updateStop('COMPLETED')}
              disabled={busy}
              className="flex h-[51px] flex-[1.3] items-center justify-center gap-1 rounded-2xl bg-[#0E7490] px-2 text-[12px] font-extrabold text-white disabled:opacity-50"
            >
              <Icon name="check_circle" className="text-[20px]" />
              Đã đến
            </button>
          </div>
        )}

        {/* ========================================== */}
        {/* ĐANG ĐỨNG LẠI SAU KHI ĐẾN — CHỜ TIẾP TỤC   */}
        {/* ========================================== */}

        {isRunning && arrivedStop && (
          <button
            type="button"
            onClick={continueToNextStop}
            className="mt-3 flex h-[51px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0E7490] text-[13px] font-extrabold text-white"
          >
            <Icon name="arrow_forward" className="text-[20px]" />
            Tiếp tục
          </button>
        )}

        {/* ========================================== */}
        {/* HOÀN THÀNH NGÀY                            */}
        {/* ========================================== */}

        {isRunning && allHandled && !arrivedStop && (
          <button
            type="button"
            onClick={() => setDialog('finish')}
            disabled={busy}
            className="mt-3 flex h-[51px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0E7490] text-[13px] font-extrabold text-white disabled:opacity-50"
          >
            <Icon name="done_all" className="text-[21px]" />
            Hoàn thành Ngày {dayNumber}
          </button>
        )}

        {/* NGÀY ĐÃ HOÀN THÀNH */}

        {dayStatus === 'COMPLETED' && (
          <button
            type="button"
            onClick={() => navigate(detailUrl)}
            className="mt-3 flex h-[51px] w-full items-center justify-center gap-2 rounded-2xl bg-[#0E7490] text-[13px] font-extrabold text-white"
          >
            <Icon name="arrow_back" className="text-[20px]" />
            Về chi tiết lịch trình
          </button>
        )}
      </div>

      {/* ============================================== */}
      {/* DIALOG — ĐÓNG BẢN ĐỒ                            */}
      {/* ============================================== */}

      {dialog === 'exit' && (
        <ConfirmDialog
          title="Đóng bản đồ?"
          message="Tiến độ đã được lưu trên Backend. Bạn có thể trở lại và tiếp tục hành trình sau."
          cancelLabel="Ở lại"
          confirmLabel="Về lịch trình"
          onClose={() => setDialog(null)}
          onConfirm={() => navigate(detailUrl)}
        />
      )}

      {/* ============================================== */}
      {/* DIALOG — BỎ QUA ĐỊA ĐIỂM                       */}
      {/* ============================================== */}

      {dialog === 'skip' && pendingStop && (
        <ConfirmDialog
          title="Bỏ qua địa điểm này?"
          message={`Bỏ qua “${pendingStop.placeName}” và chuyển tới địa điểm tiếp theo?`}
          cancelLabel="Giữ địa điểm"
          confirmLabel="Bỏ qua"
          onClose={() => setDialog(null)}
          onConfirm={() => void updateStop('SKIPPED')}
        />
      )}

      {/* ============================================== */}
      {/* DIALOG — HOÀN THÀNH NGÀY                       */}
      {/* ============================================== */}

      {dialog === 'finish' && (
        <ConfirmDialog
          title={`Hoàn thành Ngày ${dayNumber}?`}
          message="Các địa điểm của ngày đã được hoàn thành hoặc bỏ qua. Tiến độ sẽ được lưu vĩnh viễn."
          cancelLabel="Để sau"
          confirmLabel="Hoàn thành ngày"
          onClose={() => setDialog(null)}
          onConfirm={() => void finishDay()}
        />
      )}

      {/* ============================================== */}
      {/* DIALOG — HOÀN THÀNH THÀNH CÔNG                  */}
      {/* ============================================== */}

      {dialog === 'done' &&
        (() => {
          const nextDay = overview?.days.find((d) => d.dayNumber === dayNumber + 1);
          const nextTargetUrl = nextDay
            ? `${itineraryDayPath(nextDay.dayNumber)}?planId=${planId}`
            : `${CLIENT_ROUTES.ITINERARY}?planId=${planId}`;
          return (
            <ConfirmDialog
              title={`Đã hoàn thành Ngày ${dayNumber}`}
              message={
                nextDay
                  ? `Tiến độ đã lưu thành công. Bạn có thể chuyển sang Ngày ${nextDay.dayNumber} ngay bây giờ.`
                  : 'Chúc mừng bạn đã hoàn thành toàn bộ lịch trình! Quay về tổng quan để xem lại và đánh giá chuyến đi.'
              }
              cancelLabel="Xem bản đồ"
              confirmLabel={nextDay ? `Sang Ngày ${nextDay.dayNumber}` : 'Về tổng quan lịch trình'}
              onClose={() => setDialog(null)}
              onConfirm={() => navigate(nextTargetUrl)}
            />
          );
        })()}

      <NoticeToast message={notice} />
    </div>
  );
}
