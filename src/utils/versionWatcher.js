/* global __APP_BUILD_VERSION__ */

const CURRENT_VERSION =
  typeof __APP_BUILD_VERSION__ !== 'undefined' ? String(__APP_BUILD_VERSION__) : '';
const RELOAD_GUARD_KEY = 'crm_skn_last_reloaded_version';
const CHECK_INTERVAL_MS = 90 * 1000;

let isChecking = false;
let lastCheckedAt = 0;

async function clearBrowserCachesAndReload(nextVersion) {
  try {
    sessionStorage.setItem(RELOAD_GUARD_KEY, nextVersion);
  } catch {}

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => {})));
    }
  } catch {}

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k).catch(() => {})));
    }
  } catch {}

  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_v', nextVersion);
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}

export async function checkForAppUpdate(force = false) {
  if (typeof window === 'undefined' || !CURRENT_VERSION || CURRENT_VERSION.startsWith('dev-')) {
    return false;
  }
  const now = Date.now();
  if (isChecking || (!force && now - lastCheckedAt < 15000)) {
    return false;
  }
  isChecking = true;
  lastCheckedAt = now;

  try {
    const res = await fetch(`/version.json?t=${now}`, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return false;
    const data = await res.json();
    const remoteVersion = String(data?.version || '').trim();
    if (!remoteVersion || remoteVersion === CURRENT_VERSION) {
      // Usuń ewentualny parametr _v z paska adresu po udanym przeładowaniu
      try {
        const curUrl = new URL(window.location.href);
        if (curUrl.searchParams.has('_v')) {
          curUrl.searchParams.delete('_v');
          window.history.replaceState({}, '', curUrl.toString());
        }
      } catch {}
      return false;
    }

    // Ochrona przed pętlą przeładowań dla tej samej wersji
    let alreadyReloadedFor = '';
    try {
      alreadyReloadedFor = sessionStorage.getItem(RELOAD_GUARD_KEY) || '';
    } catch {}
    if (alreadyReloadedFor === remoteVersion) {
      return false;
    }

    await clearBrowserCachesAndReload(remoteVersion);
    return true;
  } catch {
    return false;
  } finally {
    isChecking = false;
  }
}

export function startAppVersionWatcher() {
  if (typeof window === 'undefined' || !CURRENT_VERSION || CURRENT_VERSION.startsWith('dev-')) {
    return () => {};
  }

  // Sprawdź natychmiast przy uruchomieniu
  checkForAppUpdate(true);

  const onVisibleOrFocus = () => {
    if (document.visibilityState === 'hidden') return;
    checkForAppUpdate(false);
  };

  window.addEventListener('focus', onVisibleOrFocus);
  document.addEventListener('visibilitychange', onVisibleOrFocus);
  const timer = window.setInterval(() => {
    if (document.visibilityState !== 'hidden') {
      checkForAppUpdate(false);
    }
  }, CHECK_INTERVAL_MS);

  return () => {
    window.removeEventListener('focus', onVisibleOrFocus);
    document.removeEventListener('visibilitychange', onVisibleOrFocus);
    window.clearInterval(timer);
  };
}
