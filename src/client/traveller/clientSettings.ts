import { useSyncExternalStore } from 'react';

/**
 * Cài đặt ứng dụng của du khách trên Web (lưu cục bộ trên trình duyệt và đồng bộ realtime giữa các màn hình).
 * - Thông báo: nối thật vào ClientLiveProvider (ẩn toast nổi theo từng nhóm).
 * - Định vị GPS: nối thật vào useGpsTracker & TripLiveMapPage (tắt là dừng lấy GPS và nhắc bật lại).
 */
export interface ClientAppSettings {
  pushNotification: boolean;
  tripReminder: boolean;
  weatherNotification: boolean;
  locationEnabled: boolean;
}

const STORAGE_KEY = 'smarttravel.client.settings';

export const DEFAULT_CLIENT_SETTINGS: ClientAppSettings = {
  pushNotification: true,
  tripReminder: true,
  weatherNotification: true,
  locationEnabled: true,
};

let cachedSettings: ClientAppSettings = loadFromStorage();
const listeners = new Set<() => void>();

function loadFromStorage(): ClientAppSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CLIENT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ClientAppSettings>;
    return {
      pushNotification: parsed.pushNotification ?? DEFAULT_CLIENT_SETTINGS.pushNotification,
      tripReminder: parsed.tripReminder ?? DEFAULT_CLIENT_SETTINGS.tripReminder,
      weatherNotification:
        parsed.weatherNotification ?? DEFAULT_CLIENT_SETTINGS.weatherNotification,
      locationEnabled: parsed.locationEnabled ?? DEFAULT_CLIENT_SETTINGS.locationEnabled,
    };
  } catch {
    return DEFAULT_CLIENT_SETTINGS;
  }
}

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

// Đồng bộ cài đặt giữa nhiều tab mở cùng lúc
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      cachedSettings = loadFromStorage();
      emitChange();
    }
  });
}

export function readClientSettings(): ClientAppSettings {
  return cachedSettings;
}

export function saveClientSettings(next: ClientAppSettings): void {
  cachedSettings = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Không lưu được thì vẫn giữ trong bộ nhớ cho phiên hiện tại
  }
  emitChange();
}

export function updateClientSetting<K extends keyof ClientAppSettings>(
  key: K,
  value: ClientAppSettings[K],
): ClientAppSettings {
  const next = { ...cachedSettings, [key]: value };
  saveClientSettings(next);
  return next;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Hook đọc cài đặt ứng dụng realtime (tự render lại khi đổi trong Cài đặt hoặc nút bật GPS nhanh) */
export function useClientSettings(): ClientAppSettings {
  return useSyncExternalStore(subscribe, readClientSettings, () => DEFAULT_CLIENT_SETTINGS);
}

/** Kiểm tra cài đặt có cho phép hiện thông báo nổi cho loại sự kiện này không (đồng bộ với Mobile) */
export function shouldAlertForType(
  type: string,
  settings: ClientAppSettings = cachedSettings,
): boolean {
  if (!settings.pushNotification) return false;
  if (type.startsWith('WEATHER_') && !settings.weatherNotification) return false;
  if (type.startsWith('TRIP_') && !settings.tripReminder) return false;
  return true;
}
