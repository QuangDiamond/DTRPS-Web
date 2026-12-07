import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button, Icon, PageHeader, PageLoader } from '@/shared/components';
import { NOTIFICATION_CATEGORIES, notificationTone } from '@/shared/components/notificationMeta';
import type { AppNotification } from '@/shared/utils/useNotificationCenter';
import { ADMIN_ROOT_CRUMB } from '@/admin/constants/navigation';
import { ROUTES } from '@/admin/constants/routes';
import { useLive } from '@/admin/hooks';

const formatTime = (iso: string, lang: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(lang.startsWith('en') ? 'en-GB' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

/** Hộp thư thông báo Admin: /admin/notifications — nối API thật + SSE realtime qua LiveContext */
export default function AdminNotificationsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const live = useLive();

  useEffect(() => {
    live?.loadItems();
    // Chỉ tải lại khi vừa mở trang
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!live) return <PageLoader />;

  const categoryEntries = Object.entries(live.categories);

  const handleOpen = (item: AppNotification) => {
    if (!item.read) live.markRead(item.id);
    if (item.link) navigate(item.link);
  };

  const categoryLabel = (key: string) =>
    t(`adminNotifications.categories.${key}`, {
      defaultValue: NOTIFICATION_CATEGORIES[key]?.label ?? key,
    });

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="border-b border-surface-container-high/60 pb-6">
        <PageHeader
          breadcrumbs={[ADMIN_ROOT_CRUMB, { label: t('nav.notifications'), icon: 'notifications' }]}
          eyebrow={t('adminNotifications.eyebrow')}
          eyebrowNote={live.connected ? t('adminNotifications.eyebrowNote') : undefined}
          title={t('adminNotifications.title')}
          description={t('adminNotifications.description')}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {live.unread > 0 && (
                <Button variant="neutral" icon="done_all" onClick={() => live.markAllRead()}>
                  {t('adminNotifications.markAllRead')}
                </Button>
              )}
              <Button variant="neutral" icon="refresh" onClick={() => live.loadItems()}>
                {t('adminNotifications.refresh')}
              </Button>
            </div>
          }
        />
      </div>

      {/* Bộ lọc nhóm + chưa đọc */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => live.setFilter({ category: 'all' })}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              live.filter.category === 'all'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high'
            }`}
          >
            <span>{t('adminNotifications.all')}</span>
            {live.unread > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                  live.filter.category === 'all'
                    ? 'bg-on-primary/20 text-on-primary'
                    : 'bg-primary/10 text-primary'
                }`}
              >
                {live.unread}
              </span>
            )}
          </button>

          {categoryEntries.map(([cat, unreadInCat]) => {
            const active = live.filter.category === cat;
            const icon = NOTIFICATION_CATEGORIES[cat]?.icon ?? 'notifications';
            return (
              <button
                key={cat}
                type="button"
                onClick={() => live.setFilter({ category: cat })}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high'
                }`}
              >
                <Icon name={icon} className="text-[16px]" />
                <span>{categoryLabel(cat)}</span>
                {unreadInCat > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                      active
                        ? 'bg-on-primary/20 text-on-primary'
                        : 'bg-primary/10 text-primary'
                    }`}
                  >
                    {unreadInCat}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => live.setFilter({ unreadOnly: !live.filter.unreadOnly })}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
            live.filter.unreadOnly
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-outline-variant/60 bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-high'
          }`}
        >
          <Icon name={live.filter.unreadOnly ? 'mark_email_unread' : 'inbox'} className="text-[16px]" />
          <span>{t('adminNotifications.unreadOnly')}</span>
        </button>
      </div>

      {/* Danh sách thông báo */}
      <div className="overflow-hidden rounded-2xl bg-surface-container-lowest shadow-sm">
        {live.loading && live.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <PageLoader />
          </div>
        ) : live.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <Icon
              name={live.filter.unreadOnly ? 'mark_email_read' : 'notifications_none'}
              className="text-[48px] text-outline"
            />
            <p className="font-headline-sm text-headline-sm text-on-surface">
              {live.filter.unreadOnly
                ? t('adminNotifications.emptyUnreadTitle')
                : t('adminNotifications.emptyTitle')}
            </p>
            <p className="max-w-xl font-body-md text-body-md text-on-surface-variant">
              {live.filter.unreadOnly
                ? t('adminNotifications.emptyUnreadText')
                : t('adminNotifications.emptyText')}
            </p>
            <Button icon="dashboard" onClick={() => navigate(ROUTES.DASHBOARD)}>
              {t('adminNotifications.goReview')}
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-surface-container-high/70">
            {live.items.map((item) => {
              const tone = notificationTone(item.type);
              return (
                <li
                  key={item.id}
                  className={`flex items-start gap-4 px-5 py-4 transition ${
                    item.read ? 'bg-surface-container-lowest' : 'bg-primary/[0.04]'
                  } hover:bg-surface-container-low`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpen(item)}
                    className="flex min-w-0 flex-1 items-start gap-4 text-left"
                  >
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.badge}`}
                    >
                      <Icon name={tone.icon} className="text-[20px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.read && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                        )}
                        <p
                          className={`font-body-md text-body-md text-on-surface ${
                            item.read ? 'font-medium' : 'font-semibold'
                          }`}
                        >
                          {item.title}
                        </p>
                        <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-xs font-medium text-on-surface-variant">
                          {categoryLabel(item.category)}
                        </span>
                      </div>
                      <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                        {item.message}
                      </p>
                      <p className="mt-1.5 text-xs text-outline">
                        {formatTime(item.createdAt, i18n.language)}
                      </p>
                    </div>
                  </button>

                  {!item.read && (
                    <button
                      type="button"
                      title={t('adminNotifications.markRead')}
                      onClick={() => live.markRead(item.id)}
                      className="shrink-0 rounded-lg p-1.5 text-on-surface-variant transition hover:bg-surface-container-high hover:text-primary"
                    >
                      <Icon name="done" className="text-[18px]" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {live.hasMore && (
          <div className="border-t border-surface-container-high/70 p-4 text-center">
            <Button
              variant="neutral"
              disabled={live.loadingMore}
              onClick={() => live.loadMore()}
            >
              {live.loadingMore ? t('adminNotifications.loading') : t('adminNotifications.loadMore')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
