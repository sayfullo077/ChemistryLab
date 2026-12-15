/**
 * PWA: service worker ro'yxatdan o'tkazish va "O'rnatish" taklifi.
 * Ba'zi muhitlarda (masalan, sandbox iframe) service worker taqiqlangan — xato jimgina e'tiborsiz qoldiriladi,
 * ilova odatdagidek onlayn ishlayveradi.
 */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const installAvailable = () => deferred !== null;
export function subscribeInstall(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export async function promptInstall(): Promise<void> {
  const e = deferred;
  if (!e) return;
  deferred = null;
  emit();
  try { await e.prompt(); await e.userChoice; } catch { /* foydalanuvchi bekor qildi */ }
}

export function initPwa(prod: boolean): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e as InstallPromptEvent; emit(); });
  window.addEventListener('appinstalled', () => { deferred = null; emit(); });
  if (!prod) return;
  try {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    const register = () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => undefined);
    if (document.readyState === 'complete') void register();
    else window.addEventListener('load', () => void register(), { once: true });
  } catch {
    /* service worker mavjud emas yoki taqiqlangan */
  }
}
