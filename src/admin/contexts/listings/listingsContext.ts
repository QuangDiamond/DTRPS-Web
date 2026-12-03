import { createContext } from 'react';
import type {
  ActivityItem,
  DataStatus,
  Listing,
  ListingSubType,
  ListingFormValues,
  ListingStats,
  ListingVisibility,
  RejectOptions,
} from '@/admin/types';

export interface ListingsContextValue {
  listings: Listing[];
  activities: ActivityItem[];
  /** Số liệu toàn hệ thống, cập nhật theo các thao tác trong phiên */
  stats: ListingStats;
  /** Trạng thái tải dữ liệu từ server */
  dataStatus: DataStatus;
  /** Duyệt một hoặc nhiều hồ sơ đang chờ, trả về số hồ sơ đã duyệt */
  approveListings: (ids: string[], note?: string) => number;
  rejectListing: (id: string, reason: string, options?: RejectOptions) => void;
  /** Mở lại hồ sơ bị từ chối mà đối tác đã gửi lại, trả về true nếu thành công */
  reopenListing: (id: string) => boolean;
  /** Đóng vĩnh viễn hồ sơ bị từ chối, trả về số hồ sơ đã khóa */
  lockListings: (ids: string[]) => number;
  /** Ẩn / hiện niêm yết đã duyệt, trả về số niêm yết thay đổi */
  setListingsVisibility: (ids: string[], visibility: ListingVisibility, reason?: string) => number;
  updateListing: (id: string, values: ListingFormValues) => void;
  /** Gán loại hình con (kéo theo nhóm địa điểm) cho nhiều niêm yết */
  assignCategory: (ids: string[], subType: ListingSubType) => void;
  /** Admin thêm thủ công một địa điểm (được duyệt ngay) */
  addListing: (values: ListingFormValues) => Listing;
}

export const ListingsContext = createContext<ListingsContextValue | null>(null);
