import i18n from 'i18next';
import type { BreadcrumbItem, NavItem } from '@/admin/types';
import { localizeField } from '@/shared/utils/localize';
import { ROUTES } from './routes';

const NAV_ITEMS: (NavItem & { id: string })[] = [
  {
    id: 'dashboard',
    get label() {
      return i18n.t('nav.constants.dashboard');
    },
    path: ROUTES.DASHBOARD,
    icon: 'dashboard',
  },
  {
    id: 'users',
    get label() {
      return i18n.t('nav.constants.userManagement');
    },
    path: ROUTES.USERS,
    icon: 'group',
  },
  {
    id: 'partners',
    get label() {
      return i18n.t('nav.constants.partnerManagement');
    },
    path: ROUTES.PARTNERS,
    icon: 'business_center',
  },
  {
    id: 'listings',
    get label() {
      return i18n.t('nav.constants.listingManagement');
    },
    path: ROUTES.LISTINGS,
    icon: 'store_mall_directory',
    badge: { source: 'pendingListings', tone: 'tertiary' },
  },
  {
    id: 'pois',
    get label() {
      return i18n.t('nav.constants.poiDestinations');
    },
    path: ROUTES.POIS,
    icon: 'place',
  },
  {
    id: 'placeCategories',
    get label() {
      return i18n.t('nav.constants.placeCategories');
    },
    path: ROUTES.PLACE_CATEGORIES,
    icon: 'category',
  },
  {
    id: 'tripPreferences',
    get label() {
      return i18n.t('nav.constants.tripPreferences');
    },
    path: ROUTES.TRIP_PREFERENCES,
    icon: 'tune',
  },
  {
    id: 'trips',
    get label() {
      return i18n.t('nav.constants.tripManagement');
    },
    path: ROUTES.TRIPS,
    icon: 'luggage',
  },
  {
    id: 'reviews',
    get label() {
      return i18n.t('nav.constants.reviewManagement');
    },
    path: ROUTES.REVIEWS,
    icon: 'reviews',
    // Đánh giá đang bị báo cáo, chờ xử lý
    badge: { source: 'reportedReviews', tone: 'tertiary' },
  },
  {
    id: 'payments',
    get label() {
      return i18n.t('nav.constants.adPayments');
    },
    path: ROUTES.PAYMENTS,
    icon: 'payments',
    // Phiếu sự cố thanh toán đang chờ xử lý
    badge: { source: 'paymentIssues', tone: 'tertiary' },
  },
  {
    id: 'reports',
    get label() {
      return i18n.t('nav.constants.reportsAnalytics');
    },
    path: ROUTES.REPORTS,
    icon: 'bar_chart',
  },
  {
    id: 'notifications',
    get label() {
      return i18n.t('nav.constants.notifications');
    },
    path: ROUTES.NOTIFICATIONS,
    icon: 'notifications',
    badge: { source: 'unreadNotifications', tone: 'secondary' },
  },
  {
    id: 'settings',
    get label() {
      return i18n.t('nav.constants.systemSettings');
    },
    path: ROUTES.SETTINGS,
    icon: 'settings',
  },
];
NAV_ITEMS.forEach((item) => localizeField(item, 'label', `nav.${item.id}`));

/** Menu Sidebar — nhãn đổi theo ngôn ngữ đang chọn */
export const ADMIN_NAV_ITEMS: NavItem[] = NAV_ITEMS;

export interface AdminNavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

const byId = (ids: string[]): NavItem[] =>
  ids
    .map((id) => NAV_ITEMS.find((item) => item.id === id))
    .filter((item): item is NavItem & { id: string } => Boolean(item));

/** Nhóm menu Sidebar theo luồng nghiệp vụ quản trị */
export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'overview',
    title: 'Tổng quan',
    items: byId(['dashboard', 'reports']),
  },
  {
    id: 'accounts',
    title: 'Tài khoản',
    items: byId(['users', 'partners']),
  },
  {
    id: 'places',
    title: 'Kho địa điểm',
    items: byId(['listings', 'pois', 'placeCategories']),
  },
  {
    id: 'operations',
    title: 'Vận hành & Quảng cáo',
    items: byId(['tripPreferences', 'trips', 'reviews', 'payments']),
  },
  {
    id: 'system',
    title: 'Hệ thống',
    items: byId(['notifications', 'settings']),
  },
];

/** Breadcrumb gốc dùng chung cho mọi trang admin */
export const ADMIN_ROOT_CRUMB: BreadcrumbItem = {
  get label() {
    return i18n.t('nav.constants.systemAdministration');
  },
  icon: 'home',
  to: ROUTES.DASHBOARD,
};
localizeField(ADMIN_ROOT_CRUMB, 'label', 'nav.section');
