import { lazy } from 'react';
import { Navigate, type RouteObject } from 'react-router-dom';
import {
  ClientAppLayout,
  ClientRoot,
  GuestOnlyClient,
  RequireActivePartner,
  RequireClientLogin,
  RequirePartner,
  TravellerOnly,
} from './guards';
import { CLIENT_ROUTES } from './routePaths';

// Mỗi trang một chunk riêng — chỉ tải khi mở
const WelcomePage = lazy(() => import('@/client/pages/auth/WelcomePage'));
const LoginPage = lazy(() => import('@/client/pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/client/pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/client/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/client/pages/auth/ResetPasswordPage'));
const PrivacyPolicyPage = lazy(() => import('@/client/pages/legal/PrivacyPolicyPage'));
const TermsOfServicePage = lazy(() => import('@/client/pages/legal/TermsOfServicePage'));

// Du khách
const HomePage = lazy(() => import('@/client/traveller/pages/HomePage'));
const ExplorePage = lazy(() => import('@/client/traveller/pages/ExplorePage'));

const PlaceDetailsPage = lazy(() => import('@/client/traveller/pages/PlaceDetailsPage'));
const FavoritesPage = lazy(() => import('@/client/traveller/pages/FavoritesPage'));
const TravelPreferencesPage = lazy(() => import('@/client/traveller/pages/TravelPreferencesPage'));
const ProfilePage = lazy(() => import('@/client/traveller/pages/ProfilePage'));
const EditProfilePage = lazy(() => import('@/client/traveller/pages/EditProfilePage'));
const ChangePasswordPage = lazy(() => import('@/client/traveller/pages/ChangePasswordPage'));
const SettingsPage = lazy(() => import('@/client/traveller/pages/SettingsPage'));
const MyTripsPage = lazy(() => import('@/client/traveller/pages/MyTripsPage'));
const PlanTripPage = lazy(() => import('@/client/traveller/pages/PlanTripPage'));
const EditTripPlanPage = lazy(() => import('@/client/traveller/pages/EditTripPlanPage'));
const GeneratingTripPage = lazy(() => import('@/client/traveller/pages/GeneratingTripPage'));
const SuggestedPlacesPage = lazy(() => import('@/client/traveller/pages/SuggestedPlacesPage'));
const SuggestionDetailPage = lazy(() => import('@/client/traveller/pages/SuggestionDetailPage'));
const SelectedPlacesPage = lazy(() => import('@/client/traveller/pages/SelectedPlacesPage'));
const AddLocationPage = lazy(() => import('@/client/traveller/pages/AddLocationPage'));
const ItineraryOverviewPage = lazy(() => import('@/client/traveller/pages/ItineraryOverviewPage'));
const ItineraryDetailPage = lazy(() => import('@/client/traveller/pages/ItineraryDetailPage'));
const TripLiveMapPage = lazy(() => import('@/client/traveller/pages/TripLiveMapPage'));

// Đối tác
const PartnerHomePage = lazy(() => import('@/client/partner/pages/PartnerHomePage'));
const PartnerApplicationPage = lazy(() => import('@/client/partner/pages/PartnerApplicationPage'));
const PartnerLocationsPage = lazy(() => import('@/client/partner/pages/PartnerLocationsPage'));
const PartnerNewLocationPage = lazy(() => import('@/client/partner/pages/PartnerNewLocationPage'));
const PartnerLocationPage = lazy(() => import('@/client/partner/pages/PartnerLocationPage'));
const PartnerAdsPage = lazy(() => import('@/client/partner/pages/PartnerAdsPage'));
const PartnerAdPaymentResultPage = lazy(
  () => import('@/client/partner/pages/PartnerAdPaymentResultPage'),
);
const PartnerBusinessProfilePage = lazy(
  () => import('@/client/partner/pages/PartnerBusinessProfilePage'),
);

/** Khu du khách + đối tác (admin nằm riêng dưới /admin) */
export const clientRoutes: RouteObject[] = [
  {
    element: <ClientRoot />,
    children: [
      { path: CLIENT_ROUTES.PRIVACY_POLICY, element: <PrivacyPolicyPage /> },
      { path: CLIENT_ROUTES.TERMS_OF_SERVICE, element: <TermsOfServicePage /> },
      {
        element: <GuestOnlyClient />,
        children: [
          { path: CLIENT_ROUTES.WELCOME, element: <WelcomePage /> },
          // Mỗi cổng một trang (dùng chung component, key khác nhau để đổi tab thì form làm mới)
          { path: CLIENT_ROUTES.LOGIN, element: <LoginPage key="traveller" /> },
          { path: CLIENT_ROUTES.REGISTER, element: <RegisterPage key="traveller" /> },
          {
            path: CLIENT_ROUTES.PARTNER_LOGIN,
            element: <LoginPage key="partner" portal="PARTNER" />,
          },
          {
            path: CLIENT_ROUTES.PARTNER_REGISTER,
            element: <RegisterPage key="partner" portal="PARTNER" />,
          },
        ],
      },
      // Mở được cả khi đã đăng nhập (đi từ màn Đổi mật khẩu)
      { path: CLIENT_ROUTES.FORGOT_PASSWORD, element: <ForgotPasswordPage /> },
      { path: CLIENT_ROUTES.RESET_PASSWORD, element: <ResetPasswordPage /> },

      {
        element: <ClientAppLayout />,
        children: [
          // Khách chưa đăng nhập cũng xem được: khám phá, chi tiết địa điểm (đối tác cũng xem được
          // để kiểm tra địa điểm của mình hiển thị ra sao)
          { path: CLIENT_ROUTES.EXPLORE, element: <ExplorePage /> },
          { path: CLIENT_ROUTES.PLACE_DETAIL, element: <PlaceDetailsPage /> },
          {
            // Trang chủ du khách: tài khoản đối tác về /partner
            element: <TravellerOnly />,
            children: [{ path: CLIENT_ROUTES.HOME, element: <HomePage /> }],
          },
          {
            // Cần đăng nhập
            element: <RequireClientLogin />,
            children: [
              // Tài khoản (cả hai cổng): hồ sơ cá nhân, đổi mật khẩu, cài đặt
              { path: CLIENT_ROUTES.PROFILE, element: <ProfilePage /> },
              { path: CLIENT_ROUTES.PROFILE_EDIT, element: <EditProfilePage /> },
              { path: CLIENT_ROUTES.PROFILE_PASSWORD, element: <ChangePasswordPage /> },
              { path: CLIENT_ROUTES.PROFILE_SETTINGS, element: <SettingsPage /> },
              {
                // Chỉ du khách
                element: <TravellerOnly />,
                children: [
                  { path: CLIENT_ROUTES.FAVORITES, element: <FavoritesPage /> },
                  { path: CLIENT_ROUTES.FAVORITE_DETAIL, element: <PlaceDetailsPage /> },
                  { path: CLIENT_ROUTES.PREFERENCES, element: <TravelPreferencesPage /> },
                  { path: CLIENT_ROUTES.TRIPS, element: <MyTripsPage /> },
                  { path: CLIENT_ROUTES.TRIP_PLAN, element: <PlanTripPage /> },
                  { path: CLIENT_ROUTES.TRIP_PLAN_SELECTED, element: <SelectedPlacesPage /> },
                  { path: CLIENT_ROUTES.TRIP_PLAN_EDIT, element: <EditTripPlanPage /> },
                  { path: CLIENT_ROUTES.TRIP_GENERATING, element: <GeneratingTripPage /> },
                  { path: CLIENT_ROUTES.TRIP_SUGGESTIONS, element: <SuggestedPlacesPage /> },
                  { path: CLIENT_ROUTES.TRIP_SUGGESTION_DETAIL, element: <SuggestionDetailPage /> },
                  { path: CLIENT_ROUTES.TRIP_ADD_LOCATION, element: <AddLocationPage /> },
                  { path: CLIENT_ROUTES.ITINERARY, element: <ItineraryOverviewPage /> },
                  { path: CLIENT_ROUTES.ITINERARY_DAY, element: <ItineraryDetailPage /> },
                  { path: CLIENT_ROUTES.ITINERARY_LIVE, element: <TripLiveMapPage /> },
                ],
              },

              // Đối tác: chỉ tài khoản đối tác
              {
                element: <RequirePartner />,
                children: [
                  { path: CLIENT_ROUTES.PARTNER, element: <PartnerHomePage /> },
                  { path: CLIENT_ROUTES.PARTNER_APPLY, element: <PartnerApplicationPage /> },
                  {
                    element: <RequireActivePartner />,
                    children: [
                      {
                        path: CLIENT_ROUTES.PARTNER_PROFILE,
                        element: <PartnerBusinessProfilePage />,
                      },
                      { path: CLIENT_ROUTES.PARTNER_LOCATIONS, element: <PartnerLocationsPage /> },
                      {
                        path: CLIENT_ROUTES.PARTNER_LOCATION_NEW,
                        element: <PartnerNewLocationPage />,
                      },
                      {
                        path: CLIENT_ROUTES.PARTNER_LOCATION_DETAIL,
                        element: <PartnerLocationPage />,
                      },
                      {
                        path: CLIENT_ROUTES.PARTNER_LOCATION_LEGACY,
                        element: <Navigate to={CLIENT_ROUTES.PARTNER_LOCATIONS} replace />,
                      },
                      { path: CLIENT_ROUTES.PARTNER_ADS, element: <PartnerAdsPage /> },
                      {
                        path: CLIENT_ROUTES.PARTNER_ADS_RESULT,
                        element: <PartnerAdPaymentResultPage />,
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
