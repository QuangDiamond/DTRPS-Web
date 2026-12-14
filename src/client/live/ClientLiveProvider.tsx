import { type ReactNode, useContext, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import LiveToastStack from '@/shared/components/LiveToastStack';
import { currentAccessToken } from '@/client/api/http';
import { notificationApi } from '@/client/api/notificationApi';
import { useClientI18n } from '@/client/i18n/clientI18nContext';
import { PartnerProfileContext } from '@/client/partner/partnerProfileContext';
import { shouldAlertForType, useClientSettings } from '@/client/traveller/clientSettings';
import { API_URL } from '@/shared/config';
import { useLiveEvents, useNotificationCenter } from '@/shared/utils/useNotificationCenter';
import { ClientLiveContext } from './clientLiveContext';

/**
 * Thông báo + cập nhật realtime cho du khách / đối tác: admin duyệt hồ sơ, địa điểm, đề xuất sửa
 * thì trang tự cập nhật và hiện toast — không cần tải lại trang.
 */
export default function ClientLiveProvider({
  userId,
  children,
}: {
  userId: number;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { lang } = useClientI18n();
  const partnerProfile = useContext(PartnerProfileContext);
  const settings = useClientSettings();
  const api = useMemo(
    () => ({
      streamUrl: `${API_URL}/notifications/stream`,
      getToken: currentAccessToken,
      ...notificationApi,
    }),
    // Đổi tài khoản → kết nối lại
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId],
  );
  const center = useNotificationCenter(api);

  // Hồ sơ đối tác được duyệt / từ chối / khoá → tải lại hồ sơ (kèm lấy quyền đối tác mới)
  useLiveEvents(center.subscribe, ['PARTNER_'], () => partnerProfile?.reload());

  // Lọc toast nổi theo cài đặt thông báo của người dùng (đồng bộ với Mobile)
  const visibleToasts = useMemo(
    () => center.toasts.filter((toast) => shouldAlertForType(toast.event.type, settings)),
    [center.toasts, settings],
  );

  return (
    <ClientLiveContext.Provider value={center}>
      {children}
      <LiveToastStack
        lang={pathname.startsWith('/partner') ? 'vi' : lang}
        toasts={visibleToasts}
        onClose={center.dismissToast}
        onOpen={(toast) => {
          center.dismissToast(toast.key);
          if (toast.event.notificationId) center.markRead(toast.event.notificationId);
          if (toast.event.link) navigate(toast.event.link);
        }}
      />
    </ClientLiveContext.Provider>
  );
}
