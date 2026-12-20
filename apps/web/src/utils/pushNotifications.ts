import { api } from '../services/api';

const DISMISS_KEY = 'printflow_push_prompt_dismissed_at';
const DISMISS_DURATION_MS = 1000 * 60 * 60 * 24 * 3; // 3 days

export type PushSupportState =
  | 'supported'
  | 'ios-needs-pwa'
  | 'insecure-context'
  | 'unsupported';

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  );
}

export function getPushSupportState(): PushSupportState {
  if (typeof window === 'undefined') return 'unsupported';
  if (!window.isSecureContext && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return 'insecure-context';
  }
  if (isIosDevice() && !isStandalonePwa()) {
    return 'ios-needs-pwa';
  }
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    return 'supported';
  }
  return 'unsupported';
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function wasPromptRecentlyDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
}

export function markPromptDismissed(): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

export function clearPromptDismissed(): void {
  try {
    localStorage.removeItem(DISMISS_KEY);
  } catch {
    // ignore storage errors
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  return registration;
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  try {
    if (getPushSupportState() !== 'supported') return null;
    const registration = await navigator.serviceWorker.getRegistration('/');
    if (!registration) return null;
    return registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeToWebPush(): Promise<{
  ok: boolean;
  reason?: string;
}> {
  const support = getPushSupportState();
  if (support === 'ios-needs-pwa') {
    return {
      ok: false,
      reason: 'iPhone मा सूचना पाउन पहिले Safari को Share → Add to Home Screen बाट एप इन्स्टल गर्नुहोस्।',
    };
  }
  if (support === 'insecure-context') {
    return { ok: false, reason: 'वेब पुश सूचनाका लागि HTTPS आवश्यक पर्दछ।' };
  }
  if (support !== 'supported') {
    return { ok: false, reason: 'यो ब्राउजरले वेब पुश सूचना समर्थन गर्दैन।' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      reason:
        permission === 'denied'
          ? 'ब्राउजर सेटिङमा सूचना अवरुद्ध (Blocked) गरिएको छ। कृपया अनुमति खोल्नुहोस्।'
          : 'सूचना अनुमति रद्द गरियो।',
    };
  }

  const vapid = await api.getVapidPublicKey();
  if (!vapid.enabled || !vapid.publicKey) {
    return {
      ok: false,
      reason: 'सर्भरमा VAPID कुञ्जी सेट गरिएको छैन। इन-एप सूचनाहरू सक्रिय छन्।',
    };
  }

  const registration = await registerServiceWorker();
  if (!registration) {
    return { ok: false, reason: 'Service Worker दर्ता गर्न सकिएन।' };
  }

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    try {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapid.publicKey) as BufferSource,
      });
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      if (msg.toLowerCase().includes('push service error')) {
        return {
          ok: false,
          reason:
            'ब्राउजरको पुश सेवा (FCM) बाट दर्ता हुन सकेन। यदि Brave चलाउनुहुन्छ भने Settings → Privacy & Security → "Use Google services for push messaging" अन गर्नुहोस्, Incognito मोड नचलाउनुहोस्, र VPN/फायरवाल जाँच गर्नुहोस्।',
        };
      }
      throw err;
    }
  }

  await api.subscribePush(subscription.toJSON());
  clearPromptDismissed();
  return { ok: true };
}

export async function unsubscribeFromWebPush(): Promise<void> {
  try {
    const subscription = await getCurrentPushSubscription();
    if (!subscription) return;
    const endpoint = subscription.endpoint;
    await api.unsubscribePush(endpoint).catch(() => {});
    await subscription.unsubscribe().catch(() => {});
  } catch {
    // ignore errors during logout cleanup
  }
}

export async function syncExistingPushSubscription(): Promise<void> {
  try {
    if (getPushSupportState() !== 'supported') return;
    if (getNotificationPermission() !== 'granted') return;
    const vapid = await api.getVapidPublicKey();
    if (!vapid.enabled || !vapid.publicKey) return;
    const registration = await registerServiceWorker();
    if (!registration) return;
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapid.publicKey) as BufferSource,
      });
    }
    await api.subscribePush(subscription.toJSON());
  } catch {
    // non-fatal background sync
  }
}
