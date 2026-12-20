import { lazy, type ReactNode, Suspense } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { clientRoutes } from '@/client/routes';
import { PageLoader } from '@/shared/components';
import RouteLoadError from '@/shared/components/RouteLoadError';
import { ROUTES } from '@/admin/constants/routes';
import AdminLayout from '@/admin/layouts/AdminLayout';
import { GuestOnly, RequireAuth } from './RouteGuards';

// Mỗi trang là một chunk riêng — chỉ tải khi người dùng mở trang đó
const LoginPage = lazy(() => import('@/admin/pages/Auth/Login/LoginPage'));
const ForgotPasswordPage = lazy(() => import('@/admin/pages/Auth/ForgotPassword/ForgotPasswordPage'));
const VerifyOtpPage = lazy(() => import('@/admin/pages/Auth/VerifyOtp/VerifyOtpPage'));
const ResetPasswordPage = lazy(() => import('@/admin/pages/Auth/ResetPassword/ResetPasswordPage'));
const AdminDashboardPage = lazy(() => import('@/admin/pages/AdminDashboard/AdminDashboardPage'));
const UserListPage = lazy(() => import('@/admin/pages/UserAdmin/UserListPage'));
const UserAdminDetailPage = lazy(() => import('@/admin/pages/UserAdmin/UserAdminDetailPage'));
const PartnersPage = lazy(() => import('@/admin/pages/Partners/PartnersPage'));
const PartnerDetailPage = lazy(() => import('@/admin/pages/PartnerDetail/PartnerDetailPage'));
// Duyệt địa điểm của đối tác (dữ liệu thật)
const PlaceReviewQueuePage = lazy(() => import('@/admin/pages/PlaceReview/PlaceReviewQueuePage'));
const ListingReviewPage = lazy(() => import('@/admin/pages/PlaceReview/ListingReviewPage'));
const RevisionReviewPage = lazy(() => import('@/admin/pages/PlaceReview/RevisionReviewPage'));
const PlaceCatalogPage = lazy(() => import('@/admin/pages/PlaceCatalog/PlaceCatalogPage'));
const PlaceCatalogDetailPage = lazy(() => import('@/admin/pages/PlaceCatalog/PlaceCatalogDetailPage'));
const PlaceEditorPage = lazy(() => import('@/admin/pages/PlaceCatalog/PlaceEditorPage'));
const PlaceCategoriesPage = lazy(() => import('@/admin/pages/PlaceCategories/PlaceCategoriesPage'));
const TripPreferencesPage = lazy(() => import('@/admin/pages/TripPreferences/TripPreferencesPage'));
const ReviewAdminPage = lazy(() => import('@/admin/pages/ReviewAdmin/ReviewAdminPage'));
const AdPaymentsPage = lazy(() => import('@/admin/pages/AdPayments/AdPaymentsPage'));
const TripAdminPage = lazy(() => import('@/admin/pages/TripAdmin/TripAdminPage'));
const TripAdminDetailPage = lazy(() => import('@/admin/pages/TripAdmin/TripAdminDetailPage'));
const AdminReportsPage = lazy(() => import('@/admin/pages/AdminMisc/AdminReportsPage'));
const AdminNotificationsPage = lazy(() => import('@/admin/pages/AdminMisc/AdminNotificationsPage'));
const AdminSettingsPage = lazy(() => import('@/admin/pages/SystemSettings/SystemSettingsPage'));
const AdminProfilePage = lazy(() => import('@/admin/pages/AdminMisc/AdminProfilePage'));
const NotFoundPage = lazy(() => import('@/admin/pages/NotFound/NotFoundPage'));

/** Trang toàn màn hình (đăng nhập, 404) cần Suspense riêng vì không nằm trong AdminLayout */
const fullScreen = (page: ReactNode) => (
  <Suspense fallback={<PageLoader fullScreen />}>{page}</Suspense>
);

const routes: RouteObject[] = [
  // Khu client (du khách + đối tác): /, /login, /register, /explore, /partner…
  ...clientRoutes,

  // Màn xác thực: chỉ dành cho người chưa đăng nhập
  {
    element: <GuestOnly />,
    children: [
      { path: ROUTES.LOGIN, element: fullScreen(<LoginPage />) },
      { path: ROUTES.FORGOT_PASSWORD, element: fullScreen(<ForgotPasswordPage />) },
      { path: ROUTES.VERIFY_OTP, element: fullScreen(<VerifyOtpPage />) },
      { path: ROUTES.RESET_PASSWORD, element: fullScreen(<ResetPasswordPage />) },
    ],
  },

  // Trang quản trị: bắt buộc đăng nhập (Suspense nằm trong AdminLayout để giữ Sidebar/Header)
  {
    element: <RequireAuth />,
    children: [
      {
        path: ROUTES.ROOT,
        element: <AdminLayout />,
        children: [
          { index: true, element: <Navigate to={ROUTES.DASHBOARD} replace /> },
          { path: ROUTES.DASHBOARD, element: <AdminDashboardPage /> },
          { path: ROUTES.USERS, element: <UserListPage /> },
          { path: ROUTES.USER_DETAIL, element: <UserAdminDetailPage /> },
          { path: ROUTES.PARTNERS, element: <PartnersPage /> },
          { path: ROUTES.PARTNER_DETAIL, element: <PartnerDetailPage /> },
          { path: ROUTES.LISTINGS, element: <PlaceReviewQueuePage /> },
          // Đường dẫn cũ → bộ lọc tương ứng trong hàng chờ
          {
            path: ROUTES.LISTINGS_PENDING,
            element: <Navigate to={`${ROUTES.LISTINGS}?status=pending`} replace />,
          },
          {
            path: ROUTES.LISTINGS_APPROVED,
            element: <Navigate to={`${ROUTES.LISTINGS}?status=approved`} replace />,
          },
          {
            path: ROUTES.LISTINGS_REJECTED,
            element: <Navigate to={`${ROUTES.LISTINGS}?status=rejected`} replace />,
          },
          { path: ROUTES.LISTING_REVISION, element: <RevisionReviewPage /> },
          { path: ROUTES.LISTING_REVIEW, element: <ListingReviewPage /> },
          { path: ROUTES.POIS, element: <PlaceCatalogPage /> },
          { path: ROUTES.POI_DETAIL, element: <PlaceCatalogDetailPage /> },
          // Admin thêm / sửa địa điểm trực tiếp (không qua đối tác)
          { path: ROUTES.POI_NEW, element: <PlaceEditorPage /> },
          { path: ROUTES.POI_EDIT, element: <PlaceEditorPage /> },
          { path: ROUTES.PLACE_CATEGORIES, element: <PlaceCategoriesPage /> },
          { path: ROUTES.TRIP_PREFERENCES, element: <TripPreferencesPage /> },
          { path: ROUTES.REVIEWS, element: <ReviewAdminPage /> },
          { path: ROUTES.PAYMENTS, element: <AdPaymentsPage /> },
          { path: ROUTES.TRIPS, element: <TripAdminPage /> },
          { path: ROUTES.TRIP_DETAIL, element: <TripAdminDetailPage /> },
          { path: ROUTES.REPORTS, element: <AdminReportsPage /> },
          { path: ROUTES.NOTIFICATIONS, element: <AdminNotificationsPage /> },
          { path: ROUTES.SETTINGS, element: <AdminSettingsPage /> },
          { path: ROUTES.PROFILE, element: <AdminProfilePage /> },
        ],
      },
    ],
  },

  { path: '*', element: fullScreen(<NotFoundPage />) },
];

export const router = createBrowserRouter([{ errorElement: <RouteLoadError />, children: routes }]);
