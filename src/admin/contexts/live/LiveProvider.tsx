import { type ReactNode, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import LiveToastStack from '@/shared/components/LiveToastStack';
import { useAuth } from '@/admin/hooks/useAuth';
import { API_URL } from '@/shared/config';
import { notificationService } from '@/admin/services/liveNotificationService';
import { getAccessToken } from '@/admin/services/tokenStore';
import {
  type NotificationApi,
  useLiveEvents,
  useNotificationCenter,
} from '@/shared/utils/useNotificationCenter';
import { LiveContext } from './liveContext';

const SESSION_REPLACED_EVENTS = ['ADMIN_SESSION_REPLACED'];
/** Dự phòng kiểm tra phiên mỗi 5 giây (khi proxy/mạng làm chậm SSE) để tự văng mà không cần bấm */
const SESSION_POLL_MS = 5_000;

/** Đọc claim `sid` (session familyId) từ JWT access token hiện tại */
function readTokenSid(token: string | null): string | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = atob(padded);
    const payload = JSON.parse(json) as { sid?: unknown };
    return typeof payload.sid === 'string' ? payload.sid : null;
  } catch {
    return null;
  }
}

/**
 * Thông báo + cập nhật realtime cho khu admin: đối tác gửi hồ sơ / địa điểm / đề xuất sửa thì
 * hàng chờ và màn duyệt tự làm mới, kèm toast. Đặt trong AdminLayout (cần router để mở link).
 */
export default function LiveProvider({ children }: { children: ReactNode }) {
  const { admin, endReplaced } = useAuth();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const lang: 'vi' | 'en' = i18n.language.startsWith('en') ? 'en' : 'vi';
  const api = useMemo<NotificationApi | null>(
    () =>
      admin
        ? {
            streamUrl: `${API_URL}/notifications/stream`,
            getToken: getAccessToken,
            list: notificationService.list,
            unreadCount: notificationService.unreadCount,
            markRead: notificationService.markRead,
            markAllRead: notificationService.markAllRead,
          }
        : null,
    [admin],
  );
  const center = useNotificationCenter(api);

  // Thiết bị khác vừa đăng nhập cùng tài khoản Admin → đá phiên cũ ra ngay lập tức
  useLiveEvents(center.subscribe, SESSION_REPLACED_EVENTS, (event) => {
    const incomingSid = typeof event.data?.sid === 'string' ? event.data.sid : null;
    const currentSid = readTokenSid(getAccessToken());
    if (!incomingSid || (currentSid && incomingSid === currentSid)) return;
    endReplaced();
  });

  // Dự phòng: kiểm tra định kỳ khi tab đang mở / vừa quay lại tab để tự văng kể cả khi SSE bị proxy buffer
  useEffect(() => {
    if (!admin) return;
    const checkSession = () => {
      if (document.visibilityState === 'visible') {
        void notificationService.unreadCount().catch(() => undefined);
      }
    };
    const timer = window.setInterval(checkSession, SESSION_POLL_MS);
    window.addEventListener('focus', checkSession);
    document.addEventListener('visibilitychange', checkSession);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkSession);
      document.removeEventListener('visibilitychange', checkSession);
    };
  }, [admin]);

  return (
    <LiveContext.Provider value={center}>
      {children}
      <LiveToastStack
        lang={lang}
        toasts={center.toasts}
        onClose={center.dismissToast}
        onOpen={(toast) => {
          center.dismissToast(toast.key);
          if (toast.event.notificationId) center.markRead(toast.event.notificationId);
          if (toast.event.link) navigate(toast.event.link);
        }}
      />
    </LiveContext.Provider>
  );
}
