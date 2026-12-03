import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Icon, PhotoLightbox } from '@/shared/components';
import { placeCatalogService } from '@/admin/services/placeCatalogService';
import { getErrorMessage } from '@/shared/utils/error';
import {
  ACCEPTED_IMAGE_TYPES,
  canLoadImage,
  directImageUrl,
  INPUT_CLASS,
  isHttpsUrl,
} from '@/admin/pages/PlaceCatalog/placeEditorUtils';
import { usePhotoLimits } from '@/admin/pages/PlaceCatalog/usePhotoLimits';

export interface PhotoItem {
  /** id ảnh (trang chi tiết) hoặc URL (form tạo mới) */
  key: string;
  url: string;
  primary: boolean;
}

/**
 * Ảnh địa điểm: thêm bằng URL https hoặc chọn ảnh trong máy (tải lên Cloudinary), xoá, đặt ảnh chính.
 * Form tạo mới giữ ảnh trong state; trang chi tiết gọi API ngay cho từng thao tác.
 */
export default function PhotoManager({
  images,
  onAdd,
  onRemove,
  onSetCover,
  onUploadingChange,
}: {
  images: PhotoItem[];
  /** Ném lỗi để hiện thông báo (ví dụ ảnh trùng) */
  onAdd: (url: string) => Promise<void> | void;
  onRemove: (item: PhotoItem) => Promise<void> | void;
  onSetCover: (item: PhotoItem) => Promise<void> | void;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const { t } = useTranslation();
  // Giới hạn do admin chỉnh ở Cài đặt hệ thống
  const { maxImages, maxBytes, maxMb } = usePhotoLimits();
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [uploading, setUploading] = useState(0);
  /** Link ảnh trình duyệt không hiển thị được (đã lưu từ trước) */
  const [broken, setBroken] = useState<Set<string>>(new Set());
  /** Chỉ số ảnh đang mở xem phóng to (null = đóng) */
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const full = images.length >= maxImages;
  const brokenCount = images.filter((image) => broken.has(image.url)).length;

  const markBroken = (imageUrl: string, isBroken: boolean) =>
    setBroken((current) => {
      if (current.has(imageUrl) === isBroken) return current;
      const next = new Set(current);
      if (isBroken) next.add(imageUrl);
      else next.delete(imageUrl);
      return next;
    });

  const run = async (key: string, action: () => Promise<void> | void) => {
    setError('');
    setBusyKey(key);
    try {
      await action();
      return true;
    } catch (actionError) {
      setError(getErrorMessage(actionError));
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const addUrl = async () => {
    // Dán link trang Google Hình ảnh thì lấy ra link ảnh gốc
    const value = directImageUrl(url);
    if (!isHttpsUrl(value)) {
      setError(t('placeEditor.photos.httpsOnly'));
      return;
    }
    if (images.some((image) => image.url === value)) {
      setError(t('placeEditor.photos.duplicate'));
      return;
    }
    const added = await run('url', async () => {
      // Thử tải trước: link không ra ảnh thì không lưu, tránh ô ảnh trống cho du khách
      if (!(await canLoadImage(value))) throw new Error(t('placeEditor.photos.notImage'));
      await onAdd(value);
    });
    if (added) setUrl('');
  };

  const changeUploading = (delta: number) =>
    setUploading((current) => {
      const next = current + delta;
      onUploadingChange?.(next > 0);
      return next;
    });

  const uploadFiles = async (files: File[]) => {
    setError('');
    const room = maxImages - images.length;
    if (files.length > room)
      setError(t('placeEditor.photos.tooMany', { count: room, max: maxImages }));
    for (const file of files.slice(0, Math.max(room, 0))) {
      if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        setError(t('placeEditor.photos.badType'));
        continue;
      }
      if (file.size > maxBytes) {
        setError(t('placeEditor.photos.tooLarge', { mb: maxMb }));
        continue;
      }
      changeUploading(1);
      try {
        const uploaded = await placeCatalogService.uploadImage(file);
        await onAdd(uploaded);
      } catch (uploadError) {
        setError(getErrorMessage(uploadError));
      } finally {
        changeUploading(-1);
      }
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {images.map((image, idx) => {
          const isBroken = broken.has(image.url);
          return (
            <div
              key={image.key}
              className={`group flex flex-col overflow-hidden rounded-xl border bg-surface-container-lowest transition-shadow hover:shadow-sm ${
                isBroken
                  ? 'border-error'
                  : image.primary
                    ? 'border-primary/60 ring-1 ring-primary/20'
                    : 'border-surface-container'
              }`}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-container-low">
                {isBroken ? (
                  <a
                    href={image.url}
                    target="_blank"
                    rel="noreferrer"
                    title={image.url}
                    className="flex h-full w-full flex-col items-center justify-center gap-1 bg-error-container/40 text-error"
                  >
                    <Icon name="broken_image" className="text-[28px]" />
                    <span className="font-label-sm text-[11px] font-bold">
                      {t('placeEditor.photos.broken')}
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPreviewIndex(idx)}
                    aria-label={`Phóng to ảnh ${idx + 1}`}
                    className="relative h-full w-full cursor-zoom-in"
                  >
                    <img
                      src={image.url}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => markBroken(image.url, true)}
                      onLoad={() => markBroken(image.url, false)}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="pointer-events-none absolute right-2 bottom-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-xs transition-opacity group-hover:opacity-100">
                      <Icon name="zoom_in" className="text-[16px]" />
                    </span>
                  </button>
                )}
                {image.primary && (
                  <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 font-label-sm text-[10px] font-bold text-on-primary shadow-xs">
                    {t('placeEditor.photos.cover')}
                  </span>
                )}
                {busyKey === image.key && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-white/60 border-t-primary" />
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                <button
                  type="button"
                  disabled={image.primary || isBroken || busyKey !== null}
                  onClick={() => void run(image.key, () => onSetCover(image))}
                  className="truncate whitespace-nowrap font-label-sm text-[11px] font-bold text-primary hover:underline disabled:text-outline disabled:no-underline"
                >
                  {image.primary
                    ? t('placeEditor.photos.isCover')
                    : t('placeEditor.photos.setCover')}
                </button>
                <button
                  type="button"
                  aria-label={t('placeEditor.photos.remove')}
                  disabled={busyKey !== null}
                  onClick={() => void run(image.key, () => onRemove(image))}
                  className="shrink-0 text-outline hover:text-error disabled:opacity-40"
                >
                  <Icon name="delete" className="text-[18px]" />
                </button>
              </div>
            </div>
          );
        })}
        {Array.from({ length: uploading }, (_, index) => (
          <div
            key={`uploading-${index}`}
            className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border border-surface-container bg-surface-container-low"
          >
            <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-outline/40 border-t-primary" />
            <span className="font-label-sm text-label-sm text-outline">
              {t('placeEditor.photos.uploading')}
            </span>
          </div>
        ))}
        {!full && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex aspect-[4/3] min-h-[9.5rem] flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low text-outline transition-colors hover:border-primary hover:text-primary"
          >
            <Icon name="add_photo_alternate" className="text-[32px]" />
            <span className="font-label-sm text-label-sm font-bold">
              {t('placeEditor.photos.pickFile')}
            </span>
          </button>
        )}
      </div>

      {previewIndex !== null && (
        <PhotoLightbox
          photos={images.map((item) => ({ url: item.url, primary: item.primary }))}
          index={previewIndex}
          onChange={setPreviewIndex}
          onClose={() => setPreviewIndex(null)}
          coverLabel={t('placeEditor.photos.cover')}
        />
      )}

      {!full && (
        <div className="flex flex-wrap gap-2">
          <input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void addUrl();
              }
            }}
            placeholder={t('placeEditor.photos.urlPlaceholder')}
            className={`${INPUT_CLASS} min-w-0 flex-1`}
          />
          <Button
            variant="secondary"
            icon="link"
            loading={busyKey === 'url'}
            disabled={!url.trim()}
            onClick={() => void addUrl()}
          >
            {t('placeEditor.photos.addUrl')}
          </Button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files) void uploadFiles(Array.from(event.target.files));
          event.target.value = '';
        }}
      />
      <p className="font-label-sm text-label-sm text-outline">
        {t('placeEditor.photos.hint', { count: images.length, max: maxImages, mb: maxMb })}
      </p>
      {brokenCount > 0 && (
        <p className="flex items-center gap-1 font-label-sm text-label-sm text-error">
          <Icon name="warning" className="text-[16px]" />
          {t('placeEditor.photos.brokenHint', { count: brokenCount })}
        </p>
      )}
      {error && <p className="font-label-sm text-label-sm text-error">{error}</p>}
    </div>
  );
}
