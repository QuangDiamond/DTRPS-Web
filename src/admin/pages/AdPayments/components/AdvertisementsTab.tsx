import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Button,
  FilterSelect,
  Icon,
  type LightboxPhoto,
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
      onChanged();
    } catch (failure) {
      showToast(getErrorMessage(failure), 'error');
    } finally {
      setBusy(false);
    }
  };

  const openPreview = (ad: AdminAdvertisement) => {
    const photos: LightboxPhoto[] = [];
    if (ad.bannerUrl) {
      photos.push({ url: ad.bannerUrl, primary: true });
    }
    if (ad.coverUrl) {
      photos.push({ url: ad.coverUrl, primary: !ad.bannerUrl });
    }
    if (photos.length > 0) {
      setLightbox({ photos, index: 0 });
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
                        onClick={() => openPreview(ad)}
                        className="group relative overflow-hidden rounded-lg border border-outline-variant/40"
                      >
                        <img
                          src={thumb}
                          alt={ad.placeName}
                          className="h-12 w-20 object-cover transition-transform group-hover:scale-105"
                        />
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
                  {ad.status === 'PENDING' && (
                    <div className="inline-flex items-center justify-end gap-1.5">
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
                    </div>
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
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableCard>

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
