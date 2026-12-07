import { useEffect, useState } from 'react';
import { type SiteInfo, siteInfoApi } from './siteInfoApi';

export const DEFAULT_SITE_LIMITS = { maxPlaceImages: 10, maxImageMb: 5 };

let cachedInfo: SiteInfo | null = null;
let inflight: Promise<SiteInfo> | null = null;

function loadSiteInfo(): Promise<SiteInfo> {
  if (cachedInfo) return Promise.resolve(cachedInfo);
  if (!inflight) {
    inflight = siteInfoApi
      .get()
      .then((info) => {
        cachedInfo = info;
        return info;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** Đọc thông tin chung & quy tắc nghiệp vụ công khai từ GET /api/site-info (cache theo phiên) */
export function useSiteInfo(): SiteInfo | null {
  const [info, setInfo] = useState<SiteInfo | null>(cachedInfo);

  useEffect(() => {
    let active = true;
    loadSiteInfo()
      .then((data) => {
        if (active) setInfo(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return info;
}
