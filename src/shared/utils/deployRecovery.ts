const RELOADED_BUILD = 'smarttravel.deploy-recovery.build';
const ENTRY_SCRIPT = 'script[type="module"][src]';
const MIN_RELOAD_INTERVAL_MS = 30_000;

/** A tab can outlive the deployment that served its entry script. */
export function installDeployRecovery(): void {
  const loadedEntry = document.querySelector<HTMLScriptElement>(ENTRY_SCRIPT)?.src;
  if (!loadedEntry) return;

  let checking = false;
  const baseUrl = new URL(import.meta.env.BASE_URL, window.location.origin);

  window.addEventListener('vite:preloadError', () => {
    if (checking || !navigator.onLine) return;
    checking = true;

    void (async () => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5_000);
      try {
        const response = await fetch(baseUrl, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) return;

        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        const source = html.querySelector(ENTRY_SCRIPT)?.getAttribute('src');
        if (!source) return;

        const latestEntry = new URL(source, baseUrl);
        if (latestEntry.origin !== baseUrl.origin || latestEntry.href === loadedEntry) return;

        // Persist the attempt before reloading. If storage is unavailable, use the manual retry UI.
        const lastAttempt = sessionStorage.getItem(RELOADED_BUILD);
        const [entry, time] = lastAttempt?.split('\n') ?? [];
        const now = Date.now();
        if (entry === latestEntry.href || now - Number(time) < MIN_RELOAD_INTERVAL_MS) return;
        sessionStorage.setItem(RELOADED_BUILD, `${latestEntry.href}\n${now}`);
        window.location.reload();
      } catch {
        // The route error screen stays available during an outage or blocked storage.
      } finally {
        window.clearTimeout(timeout);
        checking = false;
      }
    })();
  });
}
