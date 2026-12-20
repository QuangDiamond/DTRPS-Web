import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, PhotoLightbox, type LightboxPhoto } from '@/shared/components';
import {
  adApi,
  type AdPackage,
  type AdPartnerState,
  type AdPayment,
  type AdPaymentStatus,
  type AdSlotInput,
  type AdSlotPlace,
  type AdSlots,
} from '@/client/api/adApi';
import { errorMessage } from '@/client/api/http';
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_BYTES, uploadApi } from '@/client/api/uploadApi';
import { useClientLiveRefresh } from '@/client/live/clientLiveContext';
import AdPaymentActions from '@/client/partner/components/AdPaymentActions';
import { formatDate } from '@/client/partner/profileStatus';
import { CLIENT_ROUTES } from '@/client/routePaths';
import {
  type BadgeTone,
  Card,
  CardTitle,
  FormAlert,
  Heading,
  Notice,
  Spinner,
  StatusBadge,
} from '@/client/ui/Blocks';
import { PrimaryButton, SecondaryButton } from '@/client/ui/Buttons';
import { ConfirmDialog } from '@/client/ui/Overlay';

const money = (value: number) => `${Math.round(value).toLocaleString('vi-VN')}đ`;

const PAYMENT_STATUS: Record<AdPaymentStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Chờ thanh toán', tone: 'pending' },
  SUCCESS: { label: 'Thành công', tone: 'approved' },
  FAILED: { label: 'Thất bại', tone: 'rejected' },
  CANCELLED: { label: 'Đã huỷ', tone: 'draft' },
  REFUNDED: { label: 'Đã hoàn tiền', tone: 'locked' },
};

function PackageCard({
  item,
  eligiblePlaces,
  busy,
  onBuy,
}: {
  item: AdPackage;
  eligiblePlaces: number;
  busy: boolean;
  onBuy: () => void;
}) {
  const short = eligiblePlaces > 0 && eligiblePlaces < item.maxPlaces;
  return (
    <div className="flex flex-col rounded-[20px] border border-client-line bg-white p-5">
      <p className="text-[16px] font-extrabold text-client-ink">{item.name}</p>
      <p className="mt-2 text-[26px] font-extrabold text-client-primary">{money(item.price)}</p>
      {item.description && (
        <p className="mt-1 text-[12px] leading-[19px] text-client-muted">{item.description}</p>
      )}
      <ul className="mt-4 flex-1 space-y-2 text-[13px] text-client-ink">
        <li className="flex items-center gap-2">
          <Icon name="location_on" className="text-[18px] text-client-primary" />
          Quảng cáo {item.maxPlaces} địa điểm cùng lúc
        </li>
        <li className="flex items-center gap-2">
          <Icon name="event" className="text-[18px] text-client-primary" />
          Trong {item.durationDays} ngày
        </li>
        <li className="flex items-center gap-2">
          <Icon name="home" className="text-[18px] text-client-primary" />
          Hiện ở trang chủ du khách
        </li>
      </ul>
      {short && (
        <p className="mt-3 rounded-xl bg-[#FFF4DD] p-2.5 text-[11px] leading-[17px] text-[#7A5410]">
          Bạn mới có {eligiblePlaces} địa điểm đủ điều kiện, gói này có {item.maxPlaces} lượt.
        </p>
      )}
      <PrimaryButton
        className="mt-4"
        loading={busy}
        disabled={eligiblePlaces === 0}
        onClick={onBuy}
      >
        Mua gói
      </PrimaryButton>
    </div>
  );
}

function slotStatusBadge(place: AdSlotPlace) {
  if (place.adStatus === 'PENDING' && place.selected) {
    return <StatusBadge tone="pending">Chờ Admin duyệt banner</StatusBadge>;
  }
  if (place.adStatus === 'PUBLISHED' && place.selected) {
    return <StatusBadge tone="approved">Đang chạy</StatusBadge>;
  }
  if (place.adStatus === 'REJECTED' && !place.selected) {
    return <StatusBadge tone="rejected">Banner bị từ chối</StatusBadge>;
  }
  return null;
}

const AD_LIVE_EVENTS = ['AD_', 'LISTING_'];

function SlotPicker({
  slots,
  liveTick,
  onSaved,
}: {
  slots: AdSlots;
  liveTick: number;
  onSaved: (next: AdSlots) => void;
}) {
  const initial = useMemo<AdSlotInput[]>(
    () =>
      slots.places
        .filter((place) => place.selected)
        .map((place) => ({ listingId: place.listingId, bannerUrl: place.bannerUrl ?? null })),
    [slots],
  );
  const [selected, setSelected] = useState<number[]>(() => initial.map((item) => item.listingId));
  const [customMode, setCustomMode] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(initial.map((item) => [item.listingId, Boolean(item.bannerUrl)])),
  );
  const [customUrls, setCustomUrls] = useState<Record<number, string | null>>(() =>
    Object.fromEntries(initial.map((item) => [item.listingId, item.bannerUrl])),
  );
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [uploadErrors, setUploadErrors] = useState<Record<number, string>>({});
  const [lightbox, setLightbox] = useState<{ photos: LightboxPhoto[]; index: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmDropSuspended, setConfirmDropSuspended] = useState(false);

  useEffect(() => {
    setSelected(initial.map((item) => item.listingId));
    setCustomMode(
      Object.fromEntries(initial.map((item) => [item.listingId, Boolean(item.bannerUrl)])),
    );
    setCustomUrls(Object.fromEntries(initial.map((item) => [item.listingId, item.bannerUrl])));
  }, [initial]);

  useEffect(() => {
    if (liveTick > 0) {
      setSavedNotice(null);
    }
  }, [liveTick]);

  const full = selected.length >= slots.maxPlaces;
  const currentItems: AdSlotInput[] = useMemo(
    () =>
      selected.map((id) => ({
        listingId: id,
        bannerUrl: customMode[id] ? (customUrls[id] ?? null) : null,
      })),
    [selected, customMode, customUrls],
  );
  const missingCustomBanner = currentItems.some(
    (item) => customMode[item.listingId] && !item.bannerUrl,
  );
  const changed =
    currentItems.length !== initial.length ||
    currentItems.some((item) => {
      const prev = initial.find((entry) => entry.listingId === item.listingId);
      return !prev || (prev.bannerUrl ?? null) !== item.bannerUrl;
    });
  const hasSuspended = slots.places.some((place) => place.suspended);
  const droppingSuspended = slots.places.filter(
    (place) => place.selected && place.suspended && !selected.includes(place.listingId),
  );

  const toggle = (listingId: number) => {
    setSavedNotice(null);
    setSelected((current) => {
      if (current.includes(listingId)) {
        return current.filter((id) => id !== listingId);
      }
      setCustomMode((prev) => ({ ...prev, [listingId]: false }));
      setCustomUrls((prev) => ({ ...prev, [listingId]: null }));
      return [...current, listingId];
    });
  };

  const handleBannerUpload = async (listingId: number, file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setUploadErrors((prev) => ({
        ...prev,
        [listingId]: 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.',
      }));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadErrors((prev) => ({
        ...prev,
        [listingId]: 'Ảnh tối đa 5MB.',
      }));
      return;
    }
    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[listingId];
      return next;
    });
    setUploadingId(listingId);
    setSavedNotice(null);
    try {
      const url = await uploadApi.image(file);
      setCustomMode((prev) => ({ ...prev, [listingId]: true }));
      setCustomUrls((prev) => ({ ...prev, [listingId]: url }));
    } catch (failure) {
      setUploadErrors((prev) => ({ ...prev, [listingId]: errorMessage(failure) }));
    } finally {
      setUploadingId(null);
    }
  };

  const save = async () => {
    if (missingCustomBanner) {
      setError('Vui lòng tải ảnh banner riêng hoặc chuyển về dùng ảnh đại diện địa điểm.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const next = await adApi.saveSlots(currentItems);
      onSaved(next);
      const hasPendingBanner = next.places.some(
        (place) => place.selected && place.adStatus === 'PENDING',
      );
      setSavedNotice(
        hasPendingBanner
          ? 'Đã lưu địa điểm quảng cáo. Banner tải riêng đã được gửi tới quản trị viên để kiểm duyệt.'
          : 'Đã lưu địa điểm quảng cáo.',
      );
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <CardTitle>Chọn địa điểm quảng cáo</CardTitle>
        <StatusBadge tone={full ? 'approved' : 'pending'}>
          Đã chọn {selected.length}/{slots.maxPlaces}
        </StatusBadge>
      </div>
      <p className="mt-1 text-[12px] text-client-muted">
        Bạn có thể dùng lại ảnh đại diện địa điểm để chạy ngay, hoặc tải banner riêng (cần quản trị
        viên duyệt trước khi hiển thị).
      </p>

      {hasSuspended && (
        <div className="mt-3">
          <Notice tone="warning">
            Địa điểm có quảng cáo bị quản trị viên gỡ sẽ không thể tự chọn lại trong gói hiện tại.
            Nếu địa điểm vẫn đang chiếm lượt, bạn có thể bỏ chọn để nhường lượt cho địa điểm khác.
          </Notice>
        </div>
      )}

      {slots.places.length === 0 ? (
        <p className="mt-4 text-[13px] text-client-muted">Bạn chưa có địa điểm nào.</p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {slots.places.map((place) => {
            const checked = selected.includes(place.listingId);
            const locked = !checked && (!place.eligible || full);
            const isCustom = Boolean(customMode[place.listingId]);
            const customUrl = customUrls[place.listingId] ?? null;
            const isUploading = uploadingId === place.listingId;
            const uploadErr = uploadErrors[place.listingId];
            return (
              <div
                key={place.listingId}
                className={`flex flex-col gap-3 rounded-2xl border p-3 transition-colors ${
                  checked ? 'border-client-primary bg-[#E6F5F7]' : 'border-client-line bg-white'
                } ${locked ? 'opacity-60' : ''}`}
              >
                <label
                  className={`flex items-start gap-3 ${
                    locked ? 'cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={locked}
                    onChange={() => toggle(place.listingId)}
                    className="mt-1 h-5 w-5 shrink-0 accent-[#0E7490]"
                  />
                  {place.coverUrl ? (
                    <img
                      src={place.coverUrl}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-client-field text-client-muted">
                      <Icon name="image" className="text-[22px]" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-bold text-client-ink">
                        {place.name}
                      </span>
                      {slotStatusBadge(place)}
                    </span>
                    <span className="block truncate text-[12px] text-client-muted">
                      {place.province ?? place.address}
                    </span>
                    {place.ineligibleReason && !place.selected && !place.suspended && (
                      <span className="mt-1 block text-[11px] font-semibold text-[#976207]">
                        {place.ineligibleReason}
                      </span>
                    )}
                    {place.adStatus === 'REJECTED' && !place.selected && place.rejectReason && (
                      <span className="mt-1 block text-[11px] leading-[16px] font-semibold text-[#AD3232]">
                        Lý do từ chối banner: {place.rejectReason}. Bạn có thể chọn lại với ảnh
                        banner khác hoặc dùng ảnh đại diện để chạy ngay.
                      </span>
                    )}
                    {place.suspended && (
                      <span className="mt-1 block text-[11px] font-semibold text-[#AD3232]">
                        {place.selected
                          ? `Quảng cáo bị quản trị viên gỡ: ${place.suspendReason}. Đang giữ 1 lượt — bạn có thể bỏ chọn để đổi sang địa điểm khác (không thể chọn lại trong gói hiện tại).`
                          : `Quảng cáo đã bị quản trị viên gỡ: ${place.suspendReason}. Không thể chọn lại trong gói hiện tại.`}
                      </span>
                    )}
                  </span>
                </label>

                {checked && !place.suspended && (
                  <div className="rounded-xl border border-client-line bg-white p-3">
                    <p className="text-[12px] font-bold text-client-ink">Ảnh hiển thị quảng cáo</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSavedNotice(null);
                          setCustomMode((prev) => ({ ...prev, [place.listingId]: false }));
                          setCustomUrls((prev) => ({ ...prev, [place.listingId]: null }));
                        }}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[12px] font-semibold transition-colors ${
                          !isCustom
                            ? 'border-client-primary bg-[#E6F5F7] text-client-primary'
                            : 'border-client-line bg-white text-client-ink hover:bg-client-field/40'
                        }`}
                      >
                        <Icon
                          name={!isCustom ? 'radio_button_checked' : 'radio_button_unchecked'}
                          className="text-[16px]"
                        />
                        <span>Ảnh đại diện (chạy ngay)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSavedNotice(null);
                          setCustomMode((prev) => ({ ...prev, [place.listingId]: true }));
                        }}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[12px] font-semibold transition-colors ${
                          isCustom
                            ? 'border-client-primary bg-[#E6F5F7] text-client-primary'
                            : 'border-client-line bg-white text-client-ink hover:bg-client-field/40'
                        }`}
                      >
                        <Icon
                          name={isCustom ? 'radio_button_checked' : 'radio_button_unchecked'}
                          className="text-[16px]"
                        />
                        <span>Tải banner riêng (cần duyệt)</span>
                      </button>
                    </div>

                    {!isCustom ? (
                      <p className="mt-2 text-[11px] leading-[16px] text-client-muted">
                        Ảnh đại diện của địa điểm đã được kiểm duyệt sẵn, quảng cáo sẽ hiển thị ngay
                        sau khi lưu.
                      </p>
                    ) : (
                      <div className="mt-2.5 space-y-2.5">
                        {place.adStatus === 'PUBLISHED' &&
                        Boolean(customUrl) &&
                        customUrl === place.bannerUrl ? (
                          <div className="flex items-start gap-2 rounded-xl border border-[#B7E4D1] bg-[#E6F7F0] p-2.5 text-[11px] leading-[16px] text-[#13704F]">
                            <Icon name="verified" className="mt-0.5 shrink-0 text-[16px]" />
                            <span>
                              Banner riêng này đã được quản trị viên duyệt và đang hiển thị ở trang
                              chủ du khách. Nếu bạn đổi ảnh khác, ảnh mới sẽ cần kiểm duyệt lại.
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2 rounded-xl border border-[#F2D9A8] bg-[#FFF8EB] p-2.5 text-[11px] leading-[16px] text-[#7A5410]">
                            <Icon name="info" className="mt-0.5 shrink-0 text-[16px]" />
                            <span>
                              Ảnh banner tải riêng cần quản trị viên kiểm duyệt trước khi hiển thị ở
                              trang chủ du khách. Trong thời gian chờ duyệt, quảng cáo vẫn tính vào
                              lượt của gói.
                            </span>
                          </div>
                        )}

                        {customUrl ? (
                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={() =>
                                setLightbox({
                                  photos: [
                                    { url: customUrl, primary: true },
                                    ...(place.coverUrl ? [{ url: place.coverUrl }] : []),
                                  ],
                                  index: 0,
                                })
                              }
                              className="group relative block w-full overflow-hidden rounded-xl border border-client-line"
                            >
                              <img
                                src={customUrl}
                                alt={`Banner ${place.name}`}
                                className="aspect-[16/9] w-full object-cover transition-transform group-hover:scale-[1.02]"
                              />
                              <span className="absolute right-2 bottom-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
                                Nhấn để phóng to
                              </span>
                            </button>
                            <div className="flex flex-wrap items-center gap-2">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-client-line bg-white px-3 py-1.5 text-[12px] font-semibold text-client-ink hover:bg-client-field/40">
                                <Icon name="upload" className="text-[16px]" />
                                {isUploading ? 'Đang tải…' : 'Đổi ảnh banner'}
                                <input
                                  type="file"
                                  accept={ACCEPTED_IMAGE_TYPES.join(',')}
                                  disabled={isUploading}
                                  className="hidden"
                                  onChange={(event) => {
                                    void handleBannerUpload(
                                      place.listingId,
                                      event.target.files?.[0],
                                    );
                                    event.target.value = '';
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setSavedNotice(null);
                                  setCustomMode((prev) => ({ ...prev, [place.listingId]: false }));
                                  setCustomUrls((prev) => ({ ...prev, [place.listingId]: null }));
                                }}
                                className="rounded-xl px-2.5 py-1.5 text-[12px] font-semibold text-client-muted hover:bg-client-field/40 hover:text-client-ink"
                              >
                                Về ảnh đại diện
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-client-primary/50 bg-[#F4FAFB] px-4 py-4 text-center transition-colors hover:bg-[#E6F5F7]">
                              <Icon
                                name="add_photo_alternate"
                                className="text-[24px] text-client-primary"
                              />
                              <span className="text-[12px] font-bold text-client-primary">
                                {isUploading ? 'Đang tải ảnh lên…' : 'Chọn ảnh banner riêng (16:9)'}
                              </span>
                              <span className="text-[11px] text-client-muted">
                                JPG, PNG hoặc WebP · tối đa 5MB
                              </span>
                              <input
                                type="file"
                                accept={ACCEPTED_IMAGE_TYPES.join(',')}
                                disabled={isUploading}
                                className="hidden"
                                onChange={(event) => {
                                  void handleBannerUpload(place.listingId, event.target.files?.[0]);
                                  event.target.value = '';
                                }}
                              />
                            </label>
                            <p className="mt-1.5 text-[11px] font-semibold text-[#976207]">
                              Vui lòng tải ảnh banner hoặc chuyển về ảnh đại diện địa điểm.
                            </p>
                          </div>
                        )}

                        {uploadErr && (
                          <p className="text-[11px] font-semibold text-[#AD3232]">{uploadErr}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {error && (
        <div className="mt-4">
          <FormAlert message={error} />
        </div>
      )}
      {savedNotice && !changed && (
        <p className="mt-3 text-[12px] font-semibold text-client-primary">{savedNotice}</p>
      )}
      <PrimaryButton
        className="mt-4 md:w-56"
        arrow={false}
        loading={saving}
        disabled={!changed || missingCustomBanner || uploadingId !== null}
        onClick={() => {
          if (droppingSuspended.length > 0) {
            setConfirmDropSuspended(true);
            return;
          }
          void save();
        }}
      >
        Lưu địa điểm
      </PrimaryButton>

      {confirmDropSuspended && (
        <ConfirmDialog
          title="Bỏ chọn địa điểm bị quản trị viên gỡ?"
          message={`Bạn đang bỏ chọn ${droppingSuspended.map((item) => `"${item.name}"`).join(', ')}. Bạn sẽ giải phóng lượt để chọn địa điểm khác, nhưng sẽ không thể chọn lại địa điểm này trong gói hiện tại (và quản trị viên cũng không thể bật lại quảng cáo cũ).`}
          confirmLabel="Xác nhận bỏ chọn"
          cancelLabel="Giữ lại"
          danger
          onConfirm={() => {
            setConfirmDropSuspended(false);
            void save();
          }}
          onClose={() => setConfirmDropSuspended(false)}
        />
      )}

      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          index={lightbox.index}
          coverLabel="Banner riêng"
          onChange={(index) => setLightbox((prev) => (prev ? { ...prev, index } : null))}
          onClose={() => setLightbox(null)}
        />
      )}
    </Card>
  );
}

/** Quảng cáo của đối tác: /partner/ads — mua gói, thanh toán, chọn địa điểm, gia hạn */
export default function PartnerAdsPage() {
  const [state, setState] = useState<AdPartnerState | null>(null);
  const [packages, setPackages] = useState<AdPackage[]>([]);
  const [slots, setSlots] = useState<AdSlots | null>(null);
  const [history, setHistory] = useState<AdPayment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [liveTick, setLiveTick] = useState(0);

  // Tai dong thoi 4 API: trang thai goi, danh sach goi, danh sach dia diem, lich su thanh toan
  const load = useCallback(async () => {
    try {
      const [nextState, nextPackages, nextSlots, nextHistory] = await Promise.all([
        adApi.state(),
        adApi.packages(),
        adApi.slots(),
        adApi.payments(),
      ]);
      setState(nextState);
      setPackages(nextPackages);
      setSlots(nextSlots);
      setHistory(nextHistory.items);
      setError(null);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  // Lang nghe su kien SSE (tien to AD_): khi thanh toan xong hoac admin duyet banner -> tu load lai trang
  useClientLiveRefresh(AD_LIVE_EVENTS, () => {
    setLiveTick((tick) => tick + 1);
    void load();
  });

  // Luong mua goi / gia han: goi BE tao don va nhan checkoutUrl, sau do redirect trinh duyet sang trang QR PayOS
  const pay = async (key: string, start: () => Promise<{ checkoutUrl: string }>) => {
    setBusyKey(key);
    setActionError(null);
    try {
      const { checkoutUrl } = await start();
      window.location.assign(checkoutUrl);
    } catch (failure) {
      setActionError(errorMessage(failure));
      setBusyKey(null);
    }
  };

  // Luong huy don dang cho thanh toan: goi POST /api/partner/payments/{orderCode}/cancel roi tai lai trang
  const cancelPending = async (orderCode: string) => {
    setBusyKey('cancel');
    setActionError(null);
    try {
      await adApi.cancelPayment(orderCode);
      await load();
    } catch (failure) {
      setActionError(errorMessage(failure));
    } finally {
      setBusyKey(null);
    }
  };

  if (error && !state) {
    return (
      <div>
        <Heading eyebrow="BUSINESS OWNER" title="Quảng cáo" />
        <FormAlert message={error} />
        <SecondaryButton className="md:w-48" onClick={() => void load()}>
          Thử lại
        </SecondaryButton>
      </div>
    );
  }
  if (!state || !slots) return <Spinner />;

  const { subscription, pendingPayment, renewable, eligiblePlaces } = state;
  const freeSlots = subscription ? subscription.maxPlaces - subscription.usedSlots : 0;

  return (
    <div>
      <Heading
        eyebrow="BUSINESS OWNER"
        title="Quảng cáo"
        description="Mua gói để địa điểm của bạn hiện nổi bật ở trang chủ du khách."
      />

      {actionError && <FormAlert message={actionError} />}

      {pendingPayment && (
        <Card className="border-[#F2D9A8] bg-[#FFFAF0]">
          <CardTitle>Đơn đang chờ thanh toán</CardTitle>
          <p className="mt-1 text-[13px] text-client-ink">
            {pendingPayment.packageName} · <b>{money(pendingPayment.amount)}</b>
          </p>
          <p className="mt-2 text-[12px] leading-[19px] text-[#7A5410]">
            Quét đúng mã QR, không sửa số tiền và nội dung chuyển khoản để gói được kích hoạt tự
            động.
          </p>
          <div className="mt-3 flex flex-col gap-2 md:flex-row">
            <PrimaryButton
              className="md:w-56"
              onClick={() => {
                if (pendingPayment.checkoutUrl) {
                  window.location.assign(pendingPayment.checkoutUrl);
                }
              }}
            >
              Tiếp tục thanh toán
            </PrimaryButton>
            <SecondaryButton
              className="md:w-40"
              disabled={busyKey === 'cancel'}
              onClick={() => setConfirmCancel(true)}
            >
              Huỷ đơn
            </SecondaryButton>
          </div>
          <AdPaymentActions payment={pendingPayment} onChanged={() => void load()} />
        </Card>
      )}

      {subscription ? (
        <>
          <Card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>{subscription.packageName}</CardTitle>
                <p className="mt-1 text-[13px] text-client-muted">
                  Hết hạn {formatDate(subscription.endDate)} · còn {subscription.daysLeft} ngày
                </p>
              </div>
              <StatusBadge tone="approved">Đang chạy</StatusBadge>
            </div>
            {freeSlots > 0 && (
              <p className="mt-3 text-[13px] font-semibold text-[#976207]">
                Còn {freeSlots} lượt chưa dùng, hãy chọn địa điểm bên dưới.
              </p>
            )}
            {renewable && !pendingPayment && (
              <div className="mt-4">
                <Notice tone="warning">
                  Gói sắp hết hạn. Gia hạn để giữ các địa điểm đang quảng cáo.
                </Notice>
                <PrimaryButton
                  className="md:w-64"
                  loading={busyKey === 'renew'}
                  onClick={() => void pay('renew', adApi.renew)}
                >
                  Gia hạn {money(subscription.price)}
                </PrimaryButton>
              </div>
            )}
          </Card>
          <SlotPicker
            slots={slots}
            liveTick={liveTick}
            onSaved={(next) => {
              setSlots(next);
              void load();
            }}
          />
        </>
      ) : (
        !pendingPayment && (
          <>
            {eligiblePlaces === 0 && (
              <Notice tone="warning">
                Bạn cần có ít nhất 1 địa điểm đã được duyệt trước khi mua gói.{' '}
                <Link to={CLIENT_ROUTES.PARTNER_LOCATIONS} className="font-bold underline">
                  Xem địa điểm của bạn
                </Link>
              </Notice>
            )}
            <Notice>
              Khi thanh toán, hãy quét đúng mã QR, không sửa số tiền và nội dung chuyển khoản.
            </Notice>
            {packages.length === 0 ? (
              <Card>
                <p className="text-[13px] text-client-muted">Hiện chưa có gói nào được mở bán.</p>
              </Card>
            ) : (
              <div className="mb-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {packages.map((item) => (
                  <PackageCard
                    key={item.id}
                    item={item}
                    eligiblePlaces={eligiblePlaces}
                    busy={busyKey === `buy-${item.id}`}
                    onBuy={() => void pay(`buy-${item.id}`, () => adApi.checkout(item.id))}
                  />
                ))}
              </div>
            )}
          </>
        )
      )}

      {history.length > 0 && (
        <Card>
          <CardTitle>Lịch sử thanh toán</CardTitle>
          <ul className="mt-2 divide-y divide-client-line">
            {history.map((payment) => {
              const status = PAYMENT_STATUS[payment.status];
              return (
                <li key={payment.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-client-ink">
                      {payment.packageName}
                      {payment.type === 'RENEWAL' && ' (gia hạn)'}
                    </span>
                    <span className="block text-[12px] text-client-muted">
                      #{payment.orderCode} · {formatDate(payment.paidAt ?? payment.createdAt)}
                    </span>
                    <AdPaymentActions payment={payment} onChanged={() => void load()} />
                  </div>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[13px] font-bold text-client-ink">
                      {money(payment.amount)}
                    </span>
                    <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {confirmCancel && pendingPayment && (
        <ConfirmDialog
          title="Huỷ đơn thanh toán?"
          message="Nếu bạn đã chuyển khoản thì đừng huỷ, hệ thống sẽ tự xác nhận."
          confirmLabel="Huỷ đơn"
          cancelLabel="Giữ đơn"
          danger
          onConfirm={() => void cancelPending(pendingPayment.orderCode)}
          onClose={() => setConfirmCancel(false)}
        />
      )}
    </div>
  );
}
