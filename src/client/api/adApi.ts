import { clientRequest } from './http';
import type { Paged } from './types';

/** Gói quảng cáo của đối tác, thanh toán PayOS và địa điểm được quảng cáo */
export interface AdPackage {
  id: number;
  name: string;
  description: string | null;
  price: number;
  durationDays: number;
  maxPlaces: number;
}

export interface AdSubscription {
  id: number;
  packageName: string;
  price: number;
  maxPlaces: number;
  durationDays: number;
  status: string;
  startDate: string;
  endDate: string;
  daysLeft: number;
  usedSlots: number;
}

export type AdPaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

/** Phiếu sự cố mới nhất của đơn */
export interface AdPaymentIssue {
  id: number;
  status: 'OPEN' | 'RESOLVED' | 'REJECTED';
  resolutionNote: string | null;
}

export interface AdPaymentIssueInput {
  transferredAmount: number;
  transferredAt: string;
  bankReference: string;
  note: string | null;
  receiptUrl: string;
}

export interface AdPayment {
  id: number;
  orderCode: string;
  packageName: string;
  amount: number;
  currency: string;
  type: 'INITIAL' | 'RENEWAL';
  status: AdPaymentStatus;
  checkoutUrl: string | null;
  linkExpiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  issue: AdPaymentIssue | null;
}

export interface AdPartnerState {
  subscription: AdSubscription | null;
  pendingPayment: AdPayment | null;
  /** Đang trong N ngày cuối của gói (admin chỉnh ở Cài đặt hệ thống), được gia hạn */
  renewable: boolean;
  eligiblePlaces: number;
}

export type AdSlotStatus = 'PUBLISHED' | 'PENDING' | 'REJECTED' | 'SUSPENDED';

export interface AdSlotPlace {
  listingId: number;
  placeId: number;
  name: string;
  address: string | null;
  province: string | null;
  coverUrl: string | null;
  eligible: boolean;
  ineligibleReason: string | null;
  selected: boolean;
  suspended: boolean;
  suspendReason: string | null;
  adStatus: AdSlotStatus | null;
  bannerUrl: string | null;
  rejectReason: string | null;
}

export interface AdSlotInput {
  listingId: number;
  bannerUrl: string | null;
}

export interface AdSlots {
  maxPlaces: number;
  places: AdSlotPlace[];
}

export interface FeaturedPlace {
  id: number;
  name: string;
  category: string | null;
  province: string | null;
  coverUrl: string | null;
  rating: number | null;
  reviewCount: number;
}

interface Checkout {
  orderCode: string;
  checkoutUrl: string;
}

const BASE = '/partner';

export const adApi = {
  // Lay danh sach goi quang cao dang mo ban
  packages: () => clientRequest<AdPackage[]>(`${BASE}/ad-packages`),
  // Lay trang thai goi hien tai, don cho thanh toan va so dia diem hop le
  state: () => clientRequest<AdPartnerState>(`${BASE}/ad-subscription`),
  // Tao don mua goi moi -> BE tao don PENDING va tra ve checkoutUrl cua PayOS
  checkout: (packageId: number) =>
    clientRequest<Checkout>(`${BASE}/ad-subscription/checkout`, {
      method: 'POST',
      body: { packageId },
    }),
  // Tao don gia han goi dang chay -> BE tra ve checkoutUrl cua PayOS
  renew: () => clientRequest<Checkout>(`${BASE}/ad-subscription/renew`, { method: 'POST' }),
  // Lay lich su cac giao dich thanh toan cua doi tac
  payments: (page = 0, size = 10) =>
    clientRequest<Paged<AdPayment>>(`${BASE}/payments?page=${page}&size=${size}`),
  // Hoi trang thai 1 don (BE tu doi soat lai voi PayOS, khong tin query tren URL)
  payment: (orderCode: string) =>
    clientRequest<AdPayment>(`${BASE}/payments/${encodeURIComponent(orderCode)}`),
  // Huy don dang cho thanh toan (BE hoi PayOS truoc de tranh huy nham don da tra tien)
  cancelPayment: (orderCode: string) =>
    clientRequest<AdPayment>(`${BASE}/payments/${encodeURIComponent(orderCode)}/cancel`, {
      method: 'POST',
    }),
  // Nut "Toi da thanh toan, kiem tra lai": yeu cau BE hoi lai PayOS ngay lap tuc
  checkPayment: (orderCode: string) =>
    clientRequest<AdPayment>(`${BASE}/payments/${encodeURIComponent(orderCode)}/check`, {
      method: 'POST',
    }),
  // Gui phieu bao su co thanh toan (kem thong tin chuyen khoan va anh bien lai) cho Admin
  reportIssue: (orderCode: string, input: AdPaymentIssueInput) =>
    clientRequest<void>(`${BASE}/payments/${encodeURIComponent(orderCode)}/issues`, {
      method: 'POST',
      body: input,
    }),
  // Lay danh sach dia diem cua doi tac de chon quang cao
  slots: () => clientRequest<AdSlots>(`${BASE}/ad-slots`),
  // Luu danh sach dia diem duoc chon quang cao (+ anh banner rieng neu co)
  saveSlots: (items: AdSlotInput[]) =>
    clientRequest<AdSlots>(`${BASE}/ad-slots`, { method: 'PUT', body: { items } }),
  // API cong khai: lay danh sach dia diem duoc tai tro hien thi o trang chu du khach
  featured: (limit = 8) =>
    clientRequest<FeaturedPlace[]>(`/featured-places?limit=${limit}`, { auth: false }),
};
