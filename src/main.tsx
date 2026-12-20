import '@/admin/config/i18n';
import './index.css';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { installDeployRecovery } from '@/shared/utils/deployRecovery';

if (import.meta.env.PROD) installDeployRecovery();

const CHUNK_RELOAD_KEY = 'smarttravel.chunkReloadAt';

/** Khi Vercel vừa deploy bản mới làm đổi hash chunk JS, tự reload 1 lần để nạp bản mới thay vì hiện trang lỗi */
function reloadOnceOnStaleChunk(): void {
  try {
    const last = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? '0');
    if (Date.now() - last < 10_000) return;
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch {
    // storage bị chặn vẫn thử reload
  }
  window.location.reload();
}

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  reloadOnceOnStaleChunk();
});

window.addEventListener('unhandledrejection', (event) => {
  const message = event.reason instanceof Error ? event.reason.message : String(event.reason ?? '');
  if (
    /Failed to fetch dynamically imported module|Importing a module script failed/i.test(message)
  ) {
    event.preventDefault();
    reloadOnceOnStaleChunk();
  }
});

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
