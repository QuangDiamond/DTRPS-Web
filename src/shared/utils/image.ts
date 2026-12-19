import type { SyntheticEvent } from 'react';

const CLOUDINARY_UPLOAD = '/image/upload/';

/**
 * Tối ưu URL ảnh hiển thị ở FE (không cần sửa BE/DB):
 * - Ảnh Cloudinary: tự chèn transform `f_auto,q_auto,w_<width>,c_limit` để nén WebP/AVIF & tiết kiệm băng thông.
 * - Ảnh ngoài (như các cổng du lịch .gov.vn tốc độ chậm, ảnh gốc nặng vài MB): bọc qua CDN `wsrv.nl`
 *   để resize đúng kích thước thẻ + chuyển sang WebP + cache toàn cầu.
 * - Luôn đi kèm `fallbackImageOnError(originalUrl)` để tự quay về link gốc nếu proxy không tải được.
 */
export function optimizeImageUrl(url: string | null | undefined, width = 640): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    // Không bọc ảnh local, ảnh đã qua wsrv.nl hoặc Google avatar
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('wsrv.nl') ||
      host.endsWith('googleusercontent.com')
    ) {
      return trimmed;
    }

    // Ảnh Cloudinary: chèn transform gọn nếu chưa có
    if (host === 'res.cloudinary.com' && parsed.pathname.includes(CLOUDINARY_UPLOAD)) {
      const idx = trimmed.indexOf(CLOUDINARY_UPLOAD);
      const after = trimmed.slice(idx + CLOUDINARY_UPLOAD.length);
      if (/^(?:f_|q_|w_|c_|t_)/.test(after)) return trimmed;
      return `${trimmed.slice(0, idx + CLOUDINARY_UPLOAD.length)}f_auto,q_auto,w_${width},c_limit/${after}`;
    }

    // Ảnh ngoài khác: resize + WebP qua Cloudflare CDN (wsrv.nl)
    return `https://wsrv.nl/?url=${encodeURIComponent(trimmed)}&w=${width}&q=80&output=webp&we`;
  } catch {
    return trimmed;
  }
}

/** Nếu ảnh qua CDN tối ưu bị lỗi, tự rơi về link gốc 1 lần để không bao giờ vỡ ảnh */
export function fallbackImageOnError(originalUrl: string | null | undefined) {
  return (event: SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    if (!originalUrl || img.dataset.fallbackApplied === '1') return;
    img.dataset.fallbackApplied = '1';
    if (img.src !== originalUrl) {
      img.src = originalUrl;
    }
  };
}
