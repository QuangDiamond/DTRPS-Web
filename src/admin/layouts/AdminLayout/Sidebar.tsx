import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '@/shared/components';
import BrandMark from '@/shared/components/BrandMark';
import { ADMIN_NAV_GROUPS } from '@/admin/constants/navigation';
import { ROUTES } from '@/admin/constants/routes';
import {
  useAuth,
  useListingReview,
  useLive,
  usePendingPaymentIssues,
  usePendingReviewReports,
  useToast,
} from '@/admin/hooks';
import type { BadgeTone, NavBadgeSource } from '@/admin/types';

const BADGE_TONE_CLASSES: Record<BadgeTone, string> = {
  tertiary: 'bg-tertiary-fixed text-on-tertiary-fixed',
  secondary: 'bg-secondary-container text-on-secondary-container',
};

export default function Sidebar() {
  // Địa điểm mới + bản sửa đang chờ duyệt (dữ liệu thật)
  const { stats: reviewStats } = useListingReview();
  const live = useLive();
  const reportedReviews = usePendingReviewReports();
  const paymentIssues = usePendingPaymentIssues();
  const badgeCounts: Record<NavBadgeSource, number> = {
    pendingListings: reviewStats.pending + reviewStats.pendingRevisions,
    unreadNotifications: live?.unread ?? 0,
    reportedReviews,
    paymentIssues,
  };
  const { pathname } = useLocation();
  const isProfileActive = pathname === ROUTES.PROFILE;
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { admin, logout } = useAuth();
  const { showToast } = useToast();
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const toggleGroup = (groupId: string) =>
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));

  const handleLogout = () => {
    logout();
    showToast(t('nav.loggedOut'), 'info');
    navigate(ROUTES.LOGIN, { replace: true });
  };

  return (
    <aside className="print:hidden fixed top-0 bottom-0 left-0 z-50 flex w-72 flex-col justify-between bg-linear-to-b from-[#0B3F3B] to-[#072A28] text-white shadow-[2px_0_16px_rgba(7,42,40,0.18)]">
      <div className="flex flex-1 flex-col overflow-y-auto">
        {/* Logo */}
        <div className="flex h-[68px] items-center gap-3 border-b border-white/10 px-space-lg">
          <BrandMark tone="dark" size="sm" subtitle="VIETNAM TRAVEL ADMIN" />
        </div>

        {/* Menu phân nhóm theo nghiệp vụ (có thể thu gọn/mở rộng mượt) */}
        <nav className="flex-1 space-y-3 px-space-md py-space-md">
          {ADMIN_NAV_GROUPS.map((group, groupIndex) => {
            const isCollapsed = Boolean(collapsedGroups[group.id]);
            const groupBadgeTotal = group.items.reduce(
              (sum, item) => sum + (item.badge ? badgeCounts[item.badge.source] : 0),
              0,
            );
            const hasActiveChild = group.items.some(
              (item) => pathname === item.path || pathname.startsWith(`${item.path}/`),
            );
            return (
              <div
                key={group.id}
                style={{ animationDelay: `${groupIndex * 45}ms` }}
                className={`animate-[fadeIn_240ms_ease-out_both] ${
                  groupIndex > 0 ? 'border-t border-white/8 pt-3' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={!isCollapsed}
                  className="group mb-1 flex w-full items-center justify-between rounded-lg px-space-sm py-1 text-left transition-colors hover:bg-white/6"
                >
                  <span
                    className={`font-label-sm text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
                      hasActiveChild && isCollapsed
                        ? 'text-[#5EEAD4]'
                        : 'text-white/45 group-hover:text-white/75'
                    }`}
                  >
                    {group.title}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {isCollapsed && groupBadgeTotal > 0 ? (
                      <span className="rounded-full bg-tertiary-fixed px-1.5 py-0.5 text-[10px] font-bold text-on-tertiary-fixed">
                        {groupBadgeTotal}
                      </span>
                    ) : null}
                    <Icon
                      name="expand_more"
                      className={`text-[16px] text-white/40 transition-transform duration-200 group-hover:text-white/75 ${
                        isCollapsed ? '-rotate-90' : 'rotate-0'
                      }`}
                    />
                  </span>
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    isCollapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
                  }`}
                >
                  <div className="space-y-1 overflow-hidden">
                    {group.items.map((item) => {
                      const badgeCount = item.badge ? badgeCounts[item.badge.source] : 0;
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          className={({ isActive }) =>
                            `group relative flex items-center justify-between rounded-xl px-space-md py-2.5 transition-all duration-150 active:scale-[0.98] ${
                              isActive
                                ? 'bg-white/12 font-semibold text-white shadow-sm before:absolute before:top-2 before:bottom-2 before:left-0 before:w-1 before:rounded-full before:bg-[#5EEAD4] before:shadow-[0_0_10px_rgba(94,234,212,0.75)]'
                                : 'text-white/72 hover:bg-white/8 hover:text-white'
                            }`
                          }
                        >
                          {({ isActive }) => (
                            <>
                              <div className="flex items-center gap-3">
                                <Icon
                                  name={item.icon}
                                  className={`text-[20px] transition-all duration-150 ${
                                    isActive
                                      ? 'text-[#5EEAD4]'
                                      : 'group-hover:scale-110 group-hover:text-[#5EEAD4]'
                                  }`}
                                />
                                <span className="font-label-md text-label-md transition-transform duration-150 group-hover:translate-x-0.5">
                                  {item.label}
                                </span>
                              </div>
                              {item.badge && badgeCount ? (
                                <span
                                  className={`animate-pulse rounded-full px-2 py-0.5 font-label-sm text-label-sm font-semibold ${BADGE_TONE_CLASSES[item.badge.tone]}`}
                                >
                                  {badgeCount}
                                </span>
                              ) : null}
                            </>
                          )}
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Thông tin admin + đăng xuất */}
      <div className="border-t border-white/10 p-space-md">
        {/* Bấm vào thẻ để mở Hồ sơ quản trị viên — thẻ được tô sáng khi đang ở trang hồ sơ */}
        <div
          className={`flex items-center justify-between rounded-xl p-space-sm transition-all ${
            isProfileActive ? 'bg-white/15 shadow-sm' : 'bg-white/6 hover:bg-white/10'
          }`}
        >
          <NavLink
            to={ROUTES.PROFILE}
            title={t('nav.profile')}
            className="flex min-w-0 flex-1 items-center gap-3"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#14B8A6]">
              <Icon name="person" className="text-[18px] text-white" />
            </div>
            <div className="flex min-w-0 flex-col">
              <span
                className={`truncate font-label-md text-label-md font-semibold ${'text-white'}`}
              >
                {admin?.name}
              </span>
              <span className={`truncate font-body-sm text-body-sm ${'text-white/60'}`}>
                {admin?.email}
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className={`shrink-0 rounded-lg p-1.5 transition-colors hover:bg-white/10 hover:text-[#FCA5A5] ${'text-white/70'}`}
            title={t('nav.logout')}
          >
            <Icon name="logout" className="text-[20px]" />
          </button>
        </div>
      </div>
    </aside>
  );
}
