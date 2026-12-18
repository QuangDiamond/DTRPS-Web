import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Icon, PageHeader } from '@/shared/components';
import { ADMIN_ROOT_CRUMB } from '@/admin/constants/navigation';
import { useLiveRefresh } from '@/admin/hooks';
import { adAdminService } from '@/admin/services/adAdminService';
import type { AdPaymentStats } from '@/admin/types';
import { AD_TAB_ICONS, AD_TABS, type AdTab, isAdTab } from './adPaymentUtils';
import AdvertisementsTab from './components/AdvertisementsTab';
import IssuesTab from './components/IssuesTab';
import PackagesTab from './components/PackagesTab';
import PaymentsTab from './components/PaymentsTab';
import SubscriptionsTab from './components/SubscriptionsTab';

const LIVE_EVENTS = ['AD_'];

/** Gói & Thanh toán: /admin/payments — giao dịch PayOS, gói đang chạy, quảng cáo, bảng giá */
export default function AdPaymentsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tabParam = params.get('tab');
  const tab: AdTab = isAdTab(tabParam) ? tabParam : 'payments';
  const [reload, setReload] = useState(0);
  const [stats, setStats] = useState<AdPaymentStats | null>(null);
  const refresh = useCallback(() => setReload((n) => n + 1), []);
  useLiveRefresh(LIVE_EVENTS, refresh);

  useEffect(() => {
    let active = true;
    adAdminService
      .paymentStats()
      .then((next) => active && setStats(next))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [reload]);

  const tabBadge = (value: AdTab): number => {
    if (value === 'issues') return stats?.openIssues ?? 0;
    if (value === 'advertisements') return stats?.pendingAds ?? 0;
    return 0;
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="border-b border-surface-container-high/60 pb-6">
        <PageHeader
          breadcrumbs={[ADMIN_ROOT_CRUMB, { label: t('nav.payments'), icon: 'payments' }]}
          eyebrow={t('adAdmin.header.eyebrow')}
          title={t('adAdmin.header.title')}
          description={t('adAdmin.header.description')}
          actions={
            <Button variant="neutral" icon="refresh" onClick={refresh}>
              {t('adAdmin.header.refresh')}
            </Button>
          }
        />
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl bg-surface-container-lowest p-3 shadow-sm">
        {AD_TABS.map((value) => {
          const badge = tabBadge(value);
          return (
            <button
              key={value}
              type="button"
              onClick={() =>
                setParams(value === 'payments' ? {} : { tab: value }, { replace: true })
              }
              className={`flex items-center gap-2 rounded-full px-4 py-2 font-label-md text-label-md transition-colors ${
                tab === value
                  ? 'bg-primary font-semibold text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-container'
              }`}
            >
              <Icon name={AD_TAB_ICONS[value]} className="text-[18px]" />
              {t(`adAdmin.tabs.${value}`)}
              {badge > 0 && (
                <span className="ml-0.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[11px] leading-none font-bold text-white shadow-xs">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'payments' && (
        <PaymentsTab
          reload={reload}
          onChanged={refresh}
          initialReview={params.get('review') === 'true'}
        />
      )}
      {tab === 'issues' && (
        <IssuesTab
          key={params.get('q') ?? ''}
          initialKeyword={params.get('q') ?? ''}
          reload={reload}
          onChanged={refresh}
        />
      )}
      {tab === 'subscriptions' && <SubscriptionsTab reload={reload} onChanged={refresh} />}
      {tab === 'advertisements' && <AdvertisementsTab reload={reload} onChanged={refresh} />}
      {tab === 'packages' && <PackagesTab reload={reload} />}
    </div>
  );
}
