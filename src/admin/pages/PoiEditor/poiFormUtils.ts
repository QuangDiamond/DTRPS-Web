import i18n from 'i18next';
import type { Poi, PoiFormValues, PoiPhoto } from '@/admin/types';
import { isValidEmail, isValidPhone, isValidUrl, VALIDATION_MESSAGES } from '@/shared/utils/validation';

export type PoiFieldChange = <K extends keyof PoiFormValues>(
  key: K,
  value: PoiFormValues[K],
) => void;

export type PoiFormErrors = Partial<Record<'name' | 'hotline' | 'website' | 'email', string>>;

export function toPoiFormValues(poi: Poi): PoiFormValues {
  const { id, updatedAt, updatedBy, source, sourceLabel, rating, reviewCount, ...values } = poi;
  return values;
}

export function isSamePoiValues(a: PoiFormValues, b: PoiFormValues): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function validatePoi(values: PoiFormValues): PoiFormErrors {
  const errors: PoiFormErrors = {};
  if (!values.name.trim()) errors.name = i18n.t('poiEditor.utils.pleaseEnterPoiDestination');
  if (values.hotline.trim() && !isValidPhone(values.hotline)) {
    errors.hotline = VALIDATION_MESSAGES.phone;
  }
  if (values.website.trim() && !isValidUrl(values.website)) {
    errors.website = VALIDATION_MESSAGES.url;
  }
  if (values.email.trim() && !isValidEmail(values.email)) {
    errors.email = VALIDATION_MESSAGES.email;
  }
  return errors;
}

/** Lấy tên thành phố từ địa chỉ, ví dụ "…, TP. Hội An, …" → "Hội An" */
export function cityFromAddress(address: string): string {
  const city = /(?:TP\.|Thành phố)\s*([^,]+)/i.exec(address)?.[1];
  if (city) return city.trim();
  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

export function formatCoordinate(value: number, axis: 'lat' | 'lng'): string {
  const direction = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${Math.abs(value).toFixed(4)}° ${direction}`;
}

/** Nhận "15.8777° N", "-15.8777" hoặc "108,3262 E" — trả về null nếu không hợp lệ */
export function parseCoordinate(input: string, axis: 'lat' | 'lng'): number | null {
  const match = /-?\d+(?:[.,]\d+)?/.exec(input);
  if (!match) return null;
  let value = Number(match[0].replace(',', '.'));
  if (/[SW]\s*$/i.test(input.trim())) value = -Math.abs(value);
  const limit = axis === 'lat' ? 90 : 180;
  return Number.isFinite(value) && Math.abs(value) <= limit ? value : null;
}

export function googleMapsUrl(latitude: number, longitude: number): string {
  return `https://maps.google.com/?q=${latitude},${longitude}`;
}

export function openStreetMapEmbedUrl(latitude: number, longitude: number): string {
  const bbox = [longitude - 0.012, latitude - 0.008, longitude + 0.012, latitude + 0.008].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik`;
}

export function totalPhotos(values: Pick<PoiFormValues, 'cover' | 'gallery'>): number {
  return (values.cover ? 1 : 0) + values.gallery.length;
}

let photoSeq = 0;

/** Đọc file ảnh người dùng chọn → PoiPhoto (dùng object URL, chưa upload lên server) */
export function readPhotoFile(
  file: File,
  uploader: string,
): Promise<PoiPhoto & { width: number; height: number }> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      photoSeq += 1;
      const sizeMb = (file.size / 1024 / 1024).toFixed(1);
      resolve({
        id: `upload-${Date.now()}-${photoSeq}`,
        url,
        caption: file.name,
        meta: i18n.t('poiEditor.utils.pxMbUploadedBy', {
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight,
          sizeMb,
          uploader,
        }),
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(i18n.t('poiEditor.utils.cannotReadImage', { name: file.name })));
    };
    image.src = url;
  });
}

/** Tên file → nhãn ngắn hiển thị trên ô gallery */
export function captionFromFileName(fileName: string): string {
  const base = fileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return base.length > 18 ? `${base.slice(0, 16)}…` : base || i18n.t('poiEditor.utils.newPhoto');
}
