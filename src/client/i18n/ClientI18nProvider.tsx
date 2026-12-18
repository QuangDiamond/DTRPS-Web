import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import {
  getCachedAutoTranslation,
  hasVietnameseChars,
  normalizeAutoKey,
  queueAutoTranslation,
  subscribeAutoTranslations,
} from './autoTranslate';
import { ClientI18nContext } from './clientI18nContext';
import { translateClientViToEn, type ClientLanguage } from './clientTranslations';

const STORAGE_KEY = 'smarttravel.client.language';

function readInitialLanguage(): ClientLanguage {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {
    // ignore storage errors
  }
  return 'vi';
}

export function ClientI18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<ClientLanguage>(readInitialLanguage);
  const [autoVersion, setAutoVersion] = useState(0);

  useEffect(() => {
    if (lang !== 'en') return;
    return subscribeAutoTranslations(() => setAutoVersion((v) => v + 1));
  }, [lang]);

  const setLang = useCallback((next: ClientLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((current) => {
      const next: ClientLanguage = current === 'vi' ? 'en' : 'vi';
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  // Đồng bộ ngôn ngữ giữa các tab trình duyệt
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && (event.newValue === 'en' || event.newValue === 'vi')) {
        setLangState(event.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const t = useCallback(
    (viText: string) => {
      void autoVersion;
      if (lang !== 'en') return viText;
      const staticHit = translateClientViToEn(viText);
      if (staticHit !== viText) return staticHit;
      const key = normalizeAutoKey(viText);
      if (!hasVietnameseChars(key)) return viText;
      const cached = getCachedAutoTranslation(key);
      if (cached !== undefined) return cached;
      queueAutoTranslation(key);
      return viText;
    },
    [lang, autoVersion],
  );

  const value = useMemo(() => ({ lang, setLang, toggleLang, t }), [lang, setLang, toggleLang, t]);

  return <ClientI18nContext.Provider value={value}>{children}</ClientI18nContext.Provider>;
}
