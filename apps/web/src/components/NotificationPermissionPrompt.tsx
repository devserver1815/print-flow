import React, { useEffect, useState } from 'react';
import { BellRing, Loader2, Share, Smartphone, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';
import {
  getNotificationPermission,
  getPushSupportState,
  markPromptDismissed,
  subscribeToWebPush,
  syncExistingPushSubscription,
  wasPromptRecentlyDismissed,
  PushSupportState,
} from '../utils/pushNotifications';

/**
 * Polite popup prompting authenticated users to allow Web Push notifications.
 * On iOS Safari (outside standalone PWA), guides the user to Add to Home Screen first.
 */
export const NotificationPermissionPrompt: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [visible, setVisible] = useState(false);
  const [supportState, setSupportState] = useState<PushSupportState>('unsupported');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !user) {
      setVisible(false);
      return;
    }

    const support = getPushSupportState();
    setSupportState(support);

    if (support === 'supported') {
      const perm = getNotificationPermission();
      if (perm === 'granted') {
        void syncExistingPushSubscription();
        setVisible(false);
        return;
      }
      if (perm === 'default' && !wasPromptRecentlyDismissed()) {
        const timer = window.setTimeout(() => setVisible(true), 1200);
        return () => window.clearTimeout(timer);
      }
    } else if (support === 'ios-needs-pwa' && !wasPromptRecentlyDismissed()) {
      const timer = window.setTimeout(() => setVisible(true), 1800);
      return () => window.clearTimeout(timer);
    }

    setVisible(false);
  }, [isAuthenticated, user?.id]);

  if (!visible) return null;

  const handleDismiss = () => {
    markPromptDismissed();
    setVisible(false);
  };

  const handleAllow = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await subscribeToWebPush();
      if (result.ok) {
        setVisible(false);
      } else {
        setError(result.reason || 'सूचना अनुमति दिन सकिएन।');
      }
    } catch (err: any) {
      setError(err?.message || 'सूचना अनुमति दिन सकिएन।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-labelledby="notification-prompt-title"
      className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm border border-stone-200 bg-white p-4 shadow-xl"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
          {supportState === 'ios-needs-pwa' ? <Smartphone size={18} /> : <BellRing size={18} />}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h4 id="notification-prompt-title" className="text-sm font-bold text-stone-900">
              {supportState === 'ios-needs-pwa'
                ? 'iPhone मा सूचना सक्रिय गर्नुहोस्'
                : 'सूचनाहरू (Notifications) सक्रिय गर्नुहोस्'}
            </h4>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="बन्द गर्नुहोस्"
              className="rounded p-1 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
            >
              <X size={14} />
            </button>
          </div>

          {supportState === 'ios-needs-pwa' ? (
            <div className="mt-1.5 space-y-2 text-xs leading-relaxed text-stone-600">
              <p>
                iPhone/iPad मा ब्याकग्राउन्ड सूचना पाउन PrintFlow लाई Home Screen मा इन्स्टल गर्नुपर्छ:
              </p>
              <ol className="list-decimal space-y-1 pl-4 text-[11px] text-stone-700">
                <li>
                  तल रहेको <Share size={12} className="inline -mt-0.5 text-sky-600" /> <strong>Share</strong> बटनमा ट्याप गर्नुहोस्।
                </li>
                <li>
                  <strong>Add to Home Screen</strong> छान्नुहोस् र <strong>Add</strong> थिच्नुहोस्।
                </li>
                <li>त्यसपछि Home Screen बाट एप खोलेर सूचना अनुमति दिनुहोस्।</li>
              </ol>
              <div className="flex justify-end pt-1">
                <Button type="button" variant="outline" size="sm" onClick={handleDismiss}>
                  बुझें
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-1.5">
              <p className="text-xs leading-relaxed text-stone-600">
                काम तोकिएको, चरण सरेको र अर्डर सम्पन्न भएको तुरुन्त जानकारी मोबाइल र ब्राउजरमा पाउनुहोस्।
              </p>
              {error && <p className="mt-2 text-[11px] font-medium text-rose-600">{error}</p>}
              <div className="mt-3 flex items-center justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleDismiss} disabled={busy}>
                  अहिले होइन
                </Button>
                <Button type="button" variant="primary" size="sm" onClick={handleAllow} disabled={busy}>
                  {busy ? (
                    <span className="flex items-center gap-1.5">
                      <Loader2 size={13} className="animate-spin" />
                      सक्रिय गर्दै...
                    </span>
                  ) : (
                    'अनुमति दिनुहोस्'
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
