/** Kiểu dữ liệu trả về từ backend cho khu client (du khách + đối tác) */

export type RoleName = 'TRAVELLER' | 'BUSINESS_OWNER' | 'ADMIN';

export interface ClientUser {
  id: number;
  name: string;
  email: string;
  phoneNumber: string | null;
  dateOfBirth: string | null;
  avatarUrl: string | null;
  status: 'ACTIVE' | 'SUSPENDED';
  roles: RoleName[];
}

export interface ProfileInput {
  name: string;
  phoneNumber: string | null;
  /** yyyy-MM-dd */
  dateOfBirth: string | null;
  avatarUrl: string | null;
}

/**
 * Sở thích du lịch (GET/PUT /api/users/me/preferences) — các list là mã tham chiếu của BE.
 * {@code interests} là mã loại hình địa điểm (place_categories), ví dụ "restaurant", "heritage".
 */
export interface TravelPreferences {
  notes: string | null;
  interests: string[];
  specialNeeds: string[];
  /** Mã trả lời cá nhân hóa (mục đích/phong cách/trải nghiệm/kỷ niệm) — dùng chung với TravelPlan */
  experiencePreferences: string[];
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  /** Số giây access token còn hiệu lực */
  expiresIn: number;
  user: ClientUser;
}

export type BusinessProfileStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';

export interface BusinessProfile {
  id: number;
  userId: number;
  ownerName: string;
  ownerEmail: string;
  businessName: string;
  taxCode: string;
  contactEmail: string;
  contactPhone: string;
  status: BusinessProfileStatus;
  /** Lý do admin đưa ra khi từ chối (INACTIVE) hoặc khóa (SUSPENDED) */
  statusNote: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessProfileInput {
  businessName: string;
  taxCode: string;
  contactEmail: string;
  contactPhone: string;
}

export interface ReferenceItem {
  id?: number;
  code: string;
  name: string;
}

/** Nhóm dịch vụ (Lưu trú, Ẩm thực…) cùng các loại con đang hoạt động */
export interface CategoryGroup extends ReferenceItem {
  subtypes: ReferenceItem[];
}

export type ListingStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

/** dayOfWeek: 1 = Thứ 2 … 7 = Chủ nhật; giờ dạng HH:mm, null khi đóng cửa */
export interface OpeningHour {
  dayOfWeek: number;
  openTime: string | null;
  closeTime: string | null;
  closed: boolean;
}

export interface PlacePrice {
  /** Ví dụ ROOM_NIGHT, TICKET, AVG_MEAL, AVG_DRINK, OTHER */
  priceType: string;
  amount: number;
  currency: string;
  description: string | null;
}

export interface PlaceImage {
  url: string;
  /** Ảnh bìa */
  primary: boolean;
}

/** Nội dung một địa điểm (đang công khai hoặc trong bản sửa) */
export interface PlaceContent {
  name: string;
  description: string | null;
  address: string;
  latitude: number;
  longitude: number;
  phone: string | null;
  website: string | null;
  group: ReferenceItem | null;
  category: ReferenceItem | null;
  /** Mọi nhóm / loại hình của địa điểm, loại hình đại diện đứng đầu */
  groups?: ReferenceItem[];
  categories?: (ReferenceItem & { groupCode?: string | null })[];
  province: ReferenceItem | null;
  openingHours: OpeningHour[];
  prices: PlacePrice[];
  images: PlaceImage[];
}

/** Địa điểm duy nhất của doanh nghiệp và trạng thái duyệt */
export interface BusinessListing extends PlaceContent {
  id: number;
  businessId: number;
  businessName: string;
  placeId: number;
  /** DRAFT khi chưa duyệt, ACTIVE khi đã công khai */
  placeStatus: string;
  status: ListingStatus;
  /** Lý do admin từ chối (khi REJECTED) */
  statusNote: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessListingInput {
  name: string;
  /** Mã loại con, ví dụ "homestay" */
  categoryCode: string;
  /** Mọi loại hình đã tích, phần tử đầu là loại hình đại diện */
  categoryCodes?: string[];
  provinceCode: string;
  address: string;
  description: string;
  latitude: number;
  longitude: number;
  phone: string | null;
  website: string | null;
  openingHours: OpeningHour[];
  prices: Omit<PlacePrice, 'currency'>[];
  images: PlaceImage[];
}

/** Bản sửa địa điểm đã duyệt — CANCELLED: đối tác đã rút lại */
export type RevisionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export type RevisionRejectCode = 'pricing' | 'location' | 'photos' | 'duplicate' | 'other';

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

/** Một dòng trong danh sách địa điểm công khai (GET /api/places) */
export interface PlaceSummary {
  id: number;
  name: string;
  group: ReferenceItem | null;
  category: ReferenceItem | null;
  groups?: ReferenceItem[];
  categories?: (ReferenceItem & { groupCode?: string | null })[];
  province: ReferenceItem | null;
  address: string | null;
  coverUrl: string | null;
  rating: number | null;
  reviewCount: number;
}

/** Chi tiết địa điểm công khai (GET /api/places/{id}) */
export interface PlaceDetail {
  summary: PlaceSummary;
  description: string | null;
  latitude: number;
  longitude: number;
  phone: string | null;
  website: string | null;
  openingHours: OpeningHour[];
  prices: PlacePrice[];
  images: PlaceImage[];
}

/**
 * Một tuỳ chọn admin-managed trên form Lập kế hoạch (đi cùng ai, ngân sách, nhịp độ, phong cách
 * ăn uống...). {@code extra} là các trường phụ tuỳ nhóm (ví dụ budget có "estimate", pace có
 * "description") — xem FormOptionService ở backend.
 */
export interface FormOption {
  recommendationConfig?: { placesPerDay?: number | null; defaultDiningStyle?: string | null } | null;
  code: string;
  label: string;
  icon: string | null;
  extra: Record<string, unknown> | null;
}

/** Một lựa chọn trong câu hỏi "Sở thích du lịch" (purpose/style/experience/memory...) */
export interface PreferenceQuestionOption {
  code: string;
  emoji: string | null;
  label: string;
}

export interface PreferenceQuestion {
  code: string;
  icon: string | null;
  title: string;
  subtitle: string | null;
  options: PreferenceQuestionOption[];
}

export interface ListingRevision {
  id: number;
  listingId: number;
  businessName: string;
  status: RevisionStatus;
  proposed: PlaceContent;
  rejectReasonCode: RevisionRejectCode | null;
  /** Góp ý của admin khi từ chối */
  partnerFeedback: string | null;
  createdAt: string;
  reviewedAt: string | null;
}
