/**
 * Hợp đồng REST API giữa Admin Web và backend.
 * Quy ước:
 * - GET ".../snapshot" trả về toàn bộ dữ liệu khởi tạo của một phân hệ (danh sách + số liệu gốc).
 * - Thao tác tạo mới gửi kèm `id` do client sinh (idempotency key) — server lưu đúng id đó,
 *   trả 409 nếu trùng.
 * - Thao tác ghi thành công trả 204 (hoặc JSON của bản ghi). Lỗi trả JSON `{ message }`.
 */
const id = (value: string) => encodeURIComponent(value);

export const ENDPOINTS = {
  auth: {
    login: '/auth/login',
    logout: '/auth/logout',
    revoke: '/auth/revoke',
    sendResetOtp: '/auth/password/otp',
    verifyResetOtp: '/auth/password/verify',
    resetPassword: '/auth/password/reset',
    changePassword: '/auth/password/change',
  },
  search: {
    reindex: '/search/index',
  },
  reports: {
    overview: '/reports/overview',
  },
  dashboard: {
    overview: '/dashboard/overview',
  },
  listings: {
    snapshot: '/listings/snapshot',
    detail: (listingId: string) => `/listings/${id(listingId)}/detail`,
    create: '/listings',
    update: (listingId: string) => `/listings/${id(listingId)}`,
    approve: '/listings/approve',
    reject: (listingId: string) => `/listings/${id(listingId)}/reject`,
    reopen: (listingId: string) => `/listings/${id(listingId)}/reopen`,
    lock: '/listings/lock',
    visibility: '/listings/visibility',
    category: '/listings/category',
  },
  // Duyệt địa điểm mới & bản sửa của đối tác (đã có ở backend)
  listingReview: {
    list: '/admin/business-listings',
    stats: '/admin/business-listings/stats',
    detail: (listingId: string) => `/admin/business-listings/${id(listingId)}`,
    approve: (listingId: string) => `/admin/business-listings/${id(listingId)}/approve`,
    reject: (listingId: string) => `/admin/business-listings/${id(listingId)}/reject`,
    suspend: (listingId: string) => `/admin/business-listings/${id(listingId)}/suspend`,
    restore: (listingId: string) => `/admin/business-listings/${id(listingId)}/restore`,
    revisions: '/admin/listing-revisions',
    revision: (revisionId: string) => `/admin/listing-revisions/${id(revisionId)}`,
    approveRevision: (revisionId: string) => `/admin/listing-revisions/${id(revisionId)}/approve`,
    rejectRevision: (revisionId: string) => `/admin/listing-revisions/${id(revisionId)}/reject`,
  },
  // Tài khoản đang đăng nhập
  me: {
    profile: '/users/me',
  },
  // Quản lý người dùng (bảng users)
  adminUsers: {
    list: '/admin/users',
    stats: '/admin/users/stats',
    detail: (userId: string) => `/admin/users/${id(userId)}`,
    status: (userId: string) => `/admin/users/${id(userId)}/status`,
  },
  // Kho địa điểm (bảng places): POI + địa điểm đối tác
  places: {
    list: '/admin/places',
    stats: '/admin/places/stats',
    detail: (placeId: string) => `/admin/places/${id(placeId)}`,
    create: '/admin/places',
    status: (placeId: string) => `/admin/places/${id(placeId)}/status`,
    hours: (placeId: string) => `/admin/places/${id(placeId)}/opening-hours`,
    images: (placeId: string) => `/admin/places/${id(placeId)}/images`,
    image: (placeId: string, imageId: string) =>
      `/admin/places/${id(placeId)}/images/${id(imageId)}`,
    primaryImage: (placeId: string, imageId: string) =>
      `/admin/places/${id(placeId)}/images/${id(imageId)}/primary`,
    prices: (placeId: string) => `/admin/places/${id(placeId)}/prices`,
    price: (placeId: string, priceId: string) =>
      `/admin/places/${id(placeId)}/prices/${id(priceId)}`,
  },
  // Loại địa điểm (loại con dưới 4 nhóm dịch vụ)
  placeCategories: {
    list: '/admin/place-categories',
    detail: (categoryId: string) => `/admin/place-categories/${id(categoryId)}`,
    status: (categoryId: string) => `/admin/place-categories/${id(categoryId)}/status`,
  },
  // Tuỳ chọn form "Lập kế hoạch" (nhịp độ, phong cách ăn uống...) do admin quản lý
  formOptions: {
    groups: '/admin/form-options',
    list: (groupCode: string) => `/admin/form-options/${id(groupCode)}`,
    create: (groupCode: string) => `/admin/form-options/${id(groupCode)}`,
    update: (optionId: string) => `/admin/form-options/options/${id(optionId)}`,
    status: (optionId: string) => `/admin/form-options/options/${id(optionId)}/status`,
  },
  // Câu hỏi cá nhân hóa sở thích (mục đích, phong cách, trải nghiệm, kỷ niệm...)
  preferenceQuestions: {
    list: '/admin/preference-questions',
    create: '/admin/preference-questions',
    update: (questionId: string) => `/admin/preference-questions/${id(questionId)}`,
    status: (questionId: string) => `/admin/preference-questions/${id(questionId)}/status`,
    createOption: (questionId: string) => `/admin/preference-questions/${id(questionId)}/options`,
    updateOption: (optionId: string) => `/admin/preference-questions/options/${id(optionId)}`,
    optionStatus: (optionId: string) =>
      `/admin/preference-questions/options/${id(optionId)}/status`,
  },
  // Quản lý đánh giá: địa điểm (ẩn / hiện kèm lý do) + chuyến đi (chỉ xem)
  reviews: {
    stats: '/admin/reviews/stats',
    places: '/admin/reviews/places',
    placeStatus: (reviewId: string) => `/admin/reviews/places/${id(reviewId)}/status`,
    trips: '/admin/reviews/trips',
    reports: '/admin/reviews/reports',
    resolveReports: (reviewId: string) => `/admin/reviews/reports/${id(reviewId)}`,
  },
  // Quản lý chuyến đi của người dùng (chỉ xem)
  trips: {
    list: '/admin/trips',
    stats: '/admin/trips/stats',
    destinations: '/admin/trips/destinations',
    detail: (tripId: string) => `/admin/trips/${id(tripId)}`,
  },
  // Gói quảng cáo & thanh toán của đối tác
  ads: {
    packages: '/admin/ad-packages',
    package: (packageId: number) => `/admin/ad-packages/${packageId}`,
    packageStatus: (packageId: number) => `/admin/ad-packages/${packageId}/status`,
    payments: '/admin/payments',
    paymentStats: '/admin/payments/stats',
    reconcile: (paymentId: number) => `/admin/payments/${paymentId}/reconcile`,
    refund: (paymentId: number) => `/admin/payments/${paymentId}/refund`,
    issues: '/admin/payment-issues',
    reconcileIssue: (issueId: number) => `/admin/payment-issues/${issueId}/reconcile`,
    activateIssue: (issueId: number) => `/admin/payment-issues/${issueId}/activate`,
    rejectIssue: (issueId: number) => `/admin/payment-issues/${issueId}/reject`,
    subscriptions: '/admin/ad-subscriptions',
    cancelSubscription: (subscriptionId: number) =>
      `/admin/ad-subscriptions/${subscriptionId}/cancel`,
    advertisements: '/admin/advertisements',
    advertisementStatus: (adId: number) => `/admin/advertisements/${adId}/status`,
    approveAdvertisement: (adId: number) => `/admin/advertisements/${adId}/approve`,
    rejectAdvertisement: (adId: number) => `/admin/advertisements/${adId}/reject`,
  },
  uploads: { image: '/uploads/images' },
  // Cài đặt hệ thống, nhật ký hoạt động, tình trạng dịch vụ ngoài
  system: {
    settings: '/admin/settings',
    settingsSection: (section: 'general' | 'rules' | 'recommendation' | 'announcement') =>
      `/admin/settings/${section}`,
    auditLogs: '/admin/audit-logs',
    auditFilters: '/admin/audit-logs/filters',
    integrations: '/admin/integrations',
    integrationCheck: (key: string) => `/admin/integrations/${id(key)}/check`,
    siteInfo: '/site-info',
  },
  // Bản đồ Goong qua backend
  maps: {
    autocomplete: '/maps/autocomplete',
    place: (placeId: string) => `/maps/places/${id(placeId)}`,
    reverse: '/maps/reverse',
  },
  reference: {
    provinces: '/reference/provinces',
    categories: '/reference/categories',
  },
  // Đối tác = hồ sơ doanh nghiệp (đã có ở backend)
  partners: {
    list: '/admin/business-profiles',
    stats: '/admin/business-profiles/stats',
    detail: (partnerId: string) => `/admin/business-profiles/${id(partnerId)}`,
    approve: (partnerId: string) => `/admin/business-profiles/${id(partnerId)}/approve`,
    reject: (partnerId: string) => `/admin/business-profiles/${id(partnerId)}/reject`,
    status: (partnerId: string) => `/admin/business-profiles/${id(partnerId)}/status`,
  },
  users: {
    snapshot: '/users/snapshot',
    profile: (userId: string) => `/users/${id(userId)}/profile`,
    sessionHistory: (userId: string) => `/users/${id(userId)}/sessions`,
    create: '/users',
    update: (userId: string) => `/users/${id(userId)}`,
    lock: '/users/lock',
    unlock: '/users/unlock',
  },
  pois: {
    snapshot: '/pois/snapshot',
    create: '/pois',
    update: (poiId: string) => `/pois/${id(poiId)}`,
  },
  notifications: {
    snapshot: '/notifications/snapshot',
    markRead: (notificationId: string) => `/notifications/${id(notificationId)}/read`,
    markAllRead: '/notifications/read-all',
    rules: '/notifications/rules',
    broadcast: '/notifications/broadcast',
  },
  settings: {
    snapshot: '/settings',
  },
  profile: {
    snapshot: '/me/profile',
    contact: '/me/contact',
    totp: '/me/2fa/totp',
    totpSetup: '/me/2fa/totp/setup',
    totpVerify: '/me/2fa/totp/verify',
    backupCodes: '/me/2fa/backup-codes',
    securityKeys: '/me/security-keys',
    revokeSessions: '/me/sessions/revoke-others',
  },
} as const;
