import { useCallback, useEffect, useState } from 'react';
import { adAdminService } from '@/admin/services/adAdminService';
import { useLiveRefresh } from './useLive';

const LIVE_EVENTS = ['AD_'];

/** Số sự cố thanh toán + banner quảng cáo chờ duyệt (badge menu "Gói & Thanh toán"), tự cập nhật realtime */
export function usePendingPaymentIssues(): number {
  const [count, setCount] = useState(0);
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload((n) => n + 1), []);
  useLiveRefresh(LIVE_EVENTS, refresh);

  useEffect(() => {
    let active = true;
    adAdminService
      .paymentStats()
      .then((stats) => active && setCount((stats.openIssues ?? 0) + (stats.pendingAds ?? 0)))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [reload]);

  return count;
}
