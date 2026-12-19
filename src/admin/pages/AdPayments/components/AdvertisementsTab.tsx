import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Button,
  FilterSelect,
  Icon,
  type LightboxPhoto,
  Modal,
  Pagination,
  PhotoLightbox,
} from '@/shared/components';
import { placeDetailPath } from '@/admin/constants/routes';
import { useToast } from '@/admin/hooks';
import {
  ADVERTISEMENT_STATUS_CLASS,
  ADVERTISEMENT_STATUSES,
  PAGE_SIZE,
  SEARCH_DELAY_MS,
} from '@/admin/pages/AdPayments/adPaymentUtils';
import { displayDate } from '@/admin/pages/PlaceReview/placeReviewUtils';
import { adAdminService } from '@/admin/services/adAdminService';
import type { AdminAdvertisement, Paged, SelectOption } from '@/admin/types';
import { getErrorMessage } from '@/shared/utils/error';
import { EmptyRow, Pill, ReasonModal, SearchBox, TableCard } from './AdParts';

type ModalAction =
  { type: 'reject'; ad: AdminAdvertisement } | { type: 'status'; ad: AdminAdvertisement };

/** Tab Quảng cáo: duyệt/từ chối banner riêng và gỡ/bật lại địa điểm đang quảng cáo */
export default function AdvertisementsTab({
  reload,
  onChanged,
}: {
  reload: number;
  onChanged: () => void;
}) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [result, setResult] = useState<Paged<AdminAdvertisement> | null>(null);
  const [keyword, setKeyword] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<ModalAction | null>(null);
  const [inspecting, setInspecting] = useState<AdminAdvertisement | null>(null);
  const [previewMode, setPreviewMode] = useState<'card' | 'raw'>('card');
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [lightbox, setLightbox] = useState<{ photos: LightboxPhoto[]; index: number } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(keyword);
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    let active = true;
    adAdminService
      .advertisements({ keyword: search, status, page: page - 1, size: PAGE_SIZE })
      .then((next) => active && setResult(next))
      .catch((failure: unknown) => active && showToast(getErrorMessage(failure), 'error'));
    return () => {
      active = false;
    };
  }, [search, status, page, reload, showToast]);

  const statusOptions = useMemo<SelectOption<string>[]>(
    () => [
      { value: 'all', label: t('adAdmin.all') },
      ...ADVERTISEMENT_STATUSES.map((value) => ({
        value,
        label: t(`adAdmin.advertisements.status.${value}`),
      })),
    ],
    [t],
  );

  const approve = async (ad: AdminAdvertisement) => {
    setApprovingId(ad.id);
    try {
      await adAdminService.approveAd(ad.id);
      showToast(t('adAdmin.advertisements.approved'));
      setInspecting((current) => (current?.id === ad.id ? null : current));
      onChanged();
    } catch (failure) {
      showToast(getErrorMessage(failure), 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const confirmModal = async (reason: string) => {
    if (!modal) return;
    setBusy(true);
    try {
      if (modal.type === 'reject') {
        await adAdminService.rejectAd(modal.ad.id, reason);
        showToast(t('adAdmin.advertisements.rejected'));
      } else {
        await adAdminService.changeAdStatus(
          modal.ad.id,
          modal.ad.status === 'PUBLISHED' ? 'SUSPENDED' : 'PUBLISHED',
          reason,
        );
        showToast(t('adAdmin.advertisements.changed'));
      }
      setModal(null);
      setInspecting(null);
      onChanged();
    } catch (failure) {
      showToast(getErrorMessage(failure), 'error');
    } finally {
      setBusy(false);
    }
  };

  const openInspect = (ad: AdminAdvertisement) => {
    setPreviewMode('card');
    setInspecting(ad);
  };

  const openLightbox = (ad: AdminAdvertisement, startIndex = 0) => {
    const photos: LightboxPhoto[] = [];
    if (ad.bannerUrl) {
      photos.push({ url: ad.bannerUrl, primary: true });
    }
    if (ad.coverUrl) {
      photos.push({ url: ad.coverUrl, primary: !ad.bannerUrl });
    }
    if (photos.length > 0) {
      setLightbox({ photos, index: Math.min(startIndex, photos.length - 1) });
    }
  };

  const th = 'px-4 py-4 font-semibold';
  const hiding = modal?.type === 'status' && modal.ad.status === 'PUBLISHED';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-2xl bg-surface-container-lowest p-4 shadow-sm lg:flex-row lg:items-end">
        <SearchBox
          value={keyword}
          placeholder={t('adAdmin.advertisements.search')}
          onChange={setKeyword}
        />
        <div className="lg:w-48">
          <FilterSelect
            label={t('adAdmin.statusLabel')}
            icon="toggle_on"
            value={status}
            options={statusOptions}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
        </div>
      </div>

      <TableCard
        footer={
          result && (
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={result.total}
              itemLabel={t('adAdmin.advertisements.items')}
              pageSizeOptions={[PAGE_SIZE]}
              onPageChange={setPage}
              onPageSizeChange={() => undefined}
            />
          )
        }
      >
        <thead>
          <tr className="bg-surface-container-low/70 font-label-sm text-label-sm tracking-wider text-on-surface-variant uppercase">
            <th className={th}>{t('adAdmin.advertisements.banner')}</th>
            <th className={th}>{t('adAdmin.advertisements.place')}</th>
            <th className={th}>{t('adAdmin.partner')}</th>
            <th className={th}>{t('adAdmin.package')}</th>
            <th className={th}>{t('adAdmin.subscriptions.period')}</th>
            <th className={th}>{t('adAdmin.statusLabel')}</th>
            <th className={`${th} text-right`}>{t('adAdmin.actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-container">
          {result?.items.length === 0 && <EmptyRow colSpan={7} />}
          {result?.items.map((ad) => {
            const thumb = ad.bannerUrl ?? ad.coverUrl;
            const hasCustomBanner = Boolean(ad.bannerUrl);
            return (
              <tr key={ad.id} className="align-top hover:bg-surface-container-low/60">
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1.5">
                    {thumb ? (
                      <button
                        type="button"
                        onClick={() => openInspect(ad)}
                        title="Xem chi tiết & banner quảng cáo"
                        className="group relative overflow-hidden rounded-lg border border-outline-variant/40"
                      >
                        <img
                          src={thumb}
                          alt={ad.placeName}
                          className="h-12 w-20 object-cover transition-transform group-hover:scale-105"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                          <Icon name="zoom_in" className="text-[18px] text-white" />
                        </span>
                      </button>
                    ) : (
                      <span className="flex h-12 w-20 items-center justify-center rounded-lg bg-surface-container text-on-surface-variant">
                        <Icon name="image" className="text-[20px]" />
                      </span>
                    )}
                    <span
                      className={
                        hasCustomBanner
                          ? 'rounded-full bg-tertiary-fixed px-2 py-0.5 text-[11px] font-semibold text-on-tertiary-fixed'
                          : 'text-[11px] text-on-surface-variant'
                      }
                    >
                      {t(
                        hasCustomBanner
                          ? 'adAdmin.advertisements.customBanner'
                          : 'adAdmin.advertisements.placeCover',
                      )}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Link
                    to={placeDetailPath(String(ad.placeId))}
                    className="font-body-md text-body-md font-semibold text-primary hover:underline"
                  >
                    {ad.placeName}
                  </Link>
                </td>
                <td className="px-4 py-3 font-body-md text-body-md text-on-surface">
                  {ad.businessName}
                </td>
                <td className="px-4 py-3 font-body-sm text-body-sm text-on-surface">
                  {ad.packageName}
                </td>
                <td className="px-4 py-3 font-body-sm text-body-sm whitespace-nowrap text-on-surface-variant">
                  {displayDate(ad.startAt)} – {displayDate(ad.endAt)}
                </td>
                <td className="px-4 py-3">
                  <Pill
                    label={t(`adAdmin.advertisements.status.${ad.status}`)}
                    className={ADVERTISEMENT_STATUS_CLASS[ad.status]}
                  />
                  {ad.suspendReason && (
                    <p className="mt-1.5 max-w-[220px] font-body-sm text-[12px] text-on-surface-variant">
                      {ad.suspendReason}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="preview"
                      onClick={() => openInspect(ad)}
                    >
                      Xem
                    </Button>
                    {ad.status === 'PENDING' && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          icon="check_circle"
                          loading={approvingId === ad.id}
                          disabled={approvingId !== null}
                          onClick={() => void approve(ad)}
                        >
                          {t('adAdmin.advertisements.approve')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon="cancel"
                          disabled={approvingId === ad.id}
                          onClick={() => setModal({ type: 'reject', ad })}
                        >
                          {t('adAdmin.advertisements.reject')}
                        </Button>
                      </>
                    )}
                    {(ad.status === 'PUBLISHED' || ad.status === 'SUSPENDED') && (
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={ad.status === 'PUBLISHED' ? 'visibility_off' : 'visibility'}
                        onClick={() => setModal({ type: 'status', ad })}
                      >
                        {t(
                          ad.status === 'PUBLISHED'
                            ? 'adAdmin.advertisements.suspend'
                            : 'adAdmin.advertisements.restore',
                        )}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableCard>

      {inspecting && !modal && (
        <Modal
          size="lg"
          title="Chi tiết & kiểm duyệt quảng cáo"
          description={`${inspecting.placeName} · ${inspecting.businessName}`}
          onClose={() => setInspecting(null)}
          footer={
            <>
              <Button variant="neutral" onClick={() => setInspecting(null)}>
                Đóng
              </Button>
              {inspecting.status === 'PENDING' && (
                <>
                  <Button
                    variant="danger"
                    icon="cancel"
                    disabled={approvingId === inspecting.id}
                    onClick={() => setModal({ type: 'reject', ad: inspecting })}
                  >
                    {t('adAdmin.advertisements.reject')}
                  </Button>
                  <Button
                    variant="primary"
                    icon="check_circle"
                    loading={approvingId === inspecting.id}
                    disabled={approvingId !== null}
                    onClick={() => void approve(inspecting)}
                  >
                    {t('adAdmin.advertisements.approve')}
                  </Button>
                </>
              )}
              {(inspecting.status === 'PUBLISHED' || inspecting.status === 'SUSPENDED') && (
                <Button
                  variant={inspecting.status === 'PUBLISHED' ? 'danger' : 'primary'}
                  icon={inspecting.status === 'PUBLISHED' ? 'visibility_off' : 'visibility'}
                  onClick={() => setModal({ type: 'status', ad: inspecting })}
                >
                  {t(
                    inspecting.status === 'PUBLISHED'
                      ? 'adAdmin.advertisements.suspend'
                      : 'adAdmin.advertisements.restore',
                  )}
                </Button>
              )}
            </>
          }
        >
          {(() => {
            const activePhoto = inspecting.bannerUrl ?? inspecting.coverUrl;
            const hasCustom = Boolean(inspecting.bannerUrl);
            return (
              <div className="flex flex-col gap-4">
                {activePhoto ? (
                  <div className="flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex rounded-xl bg-surface-container-low p-1">
                        <button
                          type="button"
                          onClick={() => setPreviewMode('card')}
                          className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                            previewMode === 'card'
                              ? 'bg-surface-container-lowest text-primary shadow-xs'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          Xem trước thẻ Trang chủ
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewMode('raw')}
                          className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                            previewMode === 'raw'
                              ? 'bg-surface-container-lowest text-primary shadow-xs'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          Ảnh gốc đầy đủ
                        </button>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon="open_in_full"
                        onClick={() => openLightbox(inspecting, 0)}
                      >
                        Phóng to
                      </Button>
                    </div>

                    {previewMode === 'card' ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => openLightbox(inspecting, 0)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            openLightbox(inspecting, 0);
                          }
                        }}
                        className="group relative h-[240px] w-full cursor-zoom-in overflow-hidden rounded-2xl bg-[#0B2230]"
                      >
                        <img
                          src={activePhoto}
                          alt={inspecting.placeName}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/15" />
                        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC94D] px-2.5 py-1 text-[11px] font-extrabold text-[#4A3300]">
                            <Icon name="campaign" className="text-[14px]" />
                            Được tài trợ
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#1F5FBF]">
                            <Icon name="verified" className="text-[14px]" />
                            Đối tác đã xác minh
                          </span>
                        </div>
                        <div className="absolute right-4 bottom-4 left-4 text-white">
                          <p className="text-[12px] font-semibold text-white/80">
                            {inspecting.businessName}
                          </p>
                          <p className="mt-0.5 text-[20px] leading-snug font-extrabold">
                            {inspecting.placeName}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openLightbox(inspecting, 0)}
                        className="group relative flex max-h-[300px] w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-2xl border border-outline-variant/40 bg-surface-container-low"
                      >
                        <img
                          src={activePhoto}
                          alt={inspecting.placeName}
                          className="max-h-[300px] w-full object-contain"
                        />
                      </button>
                    )}

                    {hasCustom && inspecting.coverUrl && (
                      <div className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant/40 bg-surface-container-low/70 p-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openLightbox(inspecting, 1)}
                            className="group relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-outline-variant/40"
                          >
                            <img
                              src={inspecting.coverUrl}
                              alt={`Ảnh gốc ${inspecting.placeName}`}
                              className="h-full w-full object-cover"
                            />
                          </button>
                          <div className="min-w-0">
                            <p className="text-[12px] font-semibold text-on-surface">
                              Ảnh đại diện gốc của địa điểm
                            </p>
                            <p className="text-[11.5px] text-on-surface-variant">
                              Đối chiếu nhanh xem banner riêng có đúng địa điểm đã duyệt không.
                            </p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon="zoom_in"
                          onClick={() => openLightbox(inspecting, 1)}
                        >
                          Xem ảnh gốc
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex h-36 flex-col items-center justify-center gap-1.5 rounded-2xl bg-surface-container-low text-on-surface-variant">
                    <Icon name="image_not_supported" className="text-[28px]" />
                    <span className="text-[13px]">Địa điểm chưa có ảnh banner hoặc ảnh bìa.</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 rounded-xl bg-surface-container-low/70 p-3.5 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                      {t('adAdmin.advertisements.place')}
                    </p>
                    <Link
                      to={placeDetailPath(String(inspecting.placeId))}
                      onClick={() => setInspecting(null)}
                      className="mt-0.5 inline-flex items-center gap-1 text-[13.5px] font-semibold text-primary hover:underline"
                    >
                      {inspecting.placeName}
                      <Icon name="open_in_new" className="text-[14px]" />
                    </Link>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                      {t('adAdmin.partner')}
                    </p>
                    <p className="mt-0.5 text-[13.5px] font-medium text-on-surface">
                      {inspecting.businessName}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                      {t('adAdmin.package')}
                    </p>
                    <p className="mt-0.5 text-[13.5px] text-on-surface">{inspecting.packageName}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                      {t('adAdmin.subscriptions.period')}
                    </p>
                    <p className="mt-0.5 text-[13.5px] text-on-surface">
                      {displayDate(inspecting.startAt)} – {displayDate(inspecting.endAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                      {t('adAdmin.statusLabel')}
                    </p>
                    <div className="mt-1">
                      <Pill
                        label={t(`adAdmin.advertisements.status.${inspecting.status}`)}
                        className={ADVERTISEMENT_STATUS_CLASS[inspecting.status]}
                      />
                    </div>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-on-surface-variant uppercase">
                      Loại ảnh hiển thị
                    </p>
                    <p className="mt-1 text-[13px] font-semibold text-on-surface">
                      {t(
                        hasCustom
                          ? 'adAdmin.advertisements.customBanner'
                          : 'adAdmin.advertisements.placeCover',
                      )}
                    </p>
                  </div>
                </div>

                {inspecting.suspendReason && (
                  <div className="flex items-start gap-2 rounded-xl bg-error-container/60 p-3 text-[13px] text-on-error-container">
                    <Icon name="info" className="mt-0.5 shrink-0 text-[18px]" />
                    <div>
                      <p className="font-semibold">Lý do gần nhất</p>
                      <p className="mt-0.5">{inspecting.suspendReason}</p>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </Modal>
      )}

      {modal && (
        <ReasonModal
          title={modal.ad.placeName}
          description={t(
            modal.type === 'reject'
              ? 'adAdmin.advertisements.rejectHint'
              : 'adAdmin.advertisements.reasonHint',
          )}
          confirmLabel={t(
            modal.type === 'reject'
              ? 'adAdmin.advertisements.reject'
              : hiding
                ? 'adAdmin.advertisements.suspend'
                : 'adAdmin.advertisements.restore',
          )}
          danger={modal.type === 'reject' || hiding}
          busy={busy}
          onConfirm={(reason) => void confirmModal(reason)}
          onClose={() => setModal(null)}
        />
      )}

      {lightbox && (
        <PhotoLightbox
          photos={lightbox.photos}
          index={lightbox.index}
          coverLabel={t('adAdmin.advertisements.customBanner')}
          onChange={(index) => setLightbox((prev) => (prev ? { ...prev, index } : null))}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
