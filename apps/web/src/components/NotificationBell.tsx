import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardList,
  Layers,
  Loader2,
  MessageSquare,
  Pencil,
  PlayCircle,
  PlusCircle,
  RotateCcw,
  Smartphone,
  Trash2,
  Truck,
} from 'lucide-react';
import { api, NotificationItem } from '../services/api';
import { AnchoredDropdown } from './AnchoredDropdown';
import {
  getNotificationPermission,
  getPushSupportState,
  subscribeToWebPush,
  unsubscribeFromWebPush,
  getCurrentPushSubscription,
} from '../utils/pushNotifications';

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'भर्खरै';
  if (minutes < 60) return `${minutes} मिनेट अघि`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} घण्टा अघि`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'हिजो';
  return `${days} दिन अघि`;
}

function renderNotificationIcon(type: NotificationItem['type']) {
  switch (type) {
    case 'order_created':
      return <PlusCircle size={15} className="text-indigo-600" />;
    case 'task_assigned':
      return <ClipboardList size={15} className="text-teal-600" />;
    case 'task_started':
      return <PlayCircle size={15} className="text-sky-600" />;
    case 'task_completed':
      return <CheckCircle2 size={15} className="text-emerald-600" />;
    case 'task_dropped':
      return <RotateCcw size={15} className="text-rose-600" />;
    case 'process_moved':
      return <ArrowRightLeft size={15} className="text-sky-600" />;
    case 'partial_received':
      return <Layers size={15} className="text-amber-600" />;
    case 'dispatch_generated':
      return <Truck size={15} className="text-emerald-700" />;
    case 'note_added':
      return <MessageSquare size={15} className="text-violet-600" />;
    case 'order_updated':
      return <Pencil size={15} className="text-amber-600" />;
    default:
      return <Bell size={15} className="text-stone-500" />;
  }
}

interface SwipeableNotificationRowProps {
  item: NotificationItem;
  onSelect: (item: NotificationItem) => void;
  onDelete: (id: string) => void;
  deleting: boolean;
}

const SWIPE_DELETE_THRESHOLD = 72;

const SwipeableNotificationRow: React.FC<SwipeableNotificationRowProps> = ({
  item,
  onSelect,
  onDelete,
  deleting,
}) => {
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startXRef = useRef<number | null>(null);
  const movedRef = useRef(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
    movedRef.current = false;
    setDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startXRef.current === null) return;
    const delta = e.touches[0].clientX - startXRef.current;
    if (Math.abs(delta) > 6) movedRef.current = true;
    // Allow left swipe only
    if (delta < 0) {
      setOffsetX(Math.max(delta, -120));
    } else {
      setOffsetX(0);
    }
  };

  const handleTouchEnd = () => {
    setDragging(false);
    startXRef.current = null;
    if (offsetX <= -SWIPE_DELETE_THRESHOLD) {
      onDelete(item.id);
    } else {
      setOffsetX(0);
    }
  };

  const handleRowClick = () => {
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    onSelect(item);
  };

  return (
    <div className="relative overflow-hidden bg-rose-600">
      {/* Swipe background */}
      <div className="pointer-events-none absolute inset-y-0 right-0 flex w-24 items-center justify-end gap-1.5 pr-4 text-[11px] font-semibold text-white">
        <Trash2 size={14} />
        हटाउनुहोस्
      </div>

      {/* Foreground row */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: dragging ? 'none' : 'transform 180ms ease-out',
        }}
        className={`group flex w-full touch-pan-y items-start gap-2 px-3 sm:px-4 py-3 text-left transition-colors ${
          item.isRead ? 'bg-white hover:bg-stone-50' : 'bg-teal-50/60 hover:bg-teal-50'
        }`}
      >
        <button
          type="button"
          onClick={handleRowClick}
          className="flex min-w-0 flex-1 items-start gap-3 text-left focus:outline-none"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white">
            {renderNotificationIcon(item.type)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p
                className={`text-xs leading-snug ${
                  item.isRead ? 'font-medium text-stone-700' : 'font-bold text-stone-900'
                }`}
              >
                {item.title}
              </p>
              {!item.isRead && (
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-teal-600" />
              )}
            </div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-stone-600">
              {item.message}
            </p>
            <p className="mt-1 text-[10px] font-medium text-stone-400">
              {formatRelativeTime(item.createdAt)}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDelete(item.id);
          }}
          disabled={deleting}
          aria-label="सूचना हटाउनुहोस्"
          title="हटाउनुहोस्"
          className="mt-0.5 flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus:outline-none disabled:opacity-40"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
};

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const closeMenu = useCallback(() => setOpen(false), []);

  const supportState = getPushSupportState();
  const permission = getNotificationPermission();

  useEffect(() => {
    let active = true;
    getCurrentPushSubscription().then((sub) => {
      if (active) setPushSubscribed(Boolean(sub) && getNotificationPermission() === 'granted');
    });
    return () => {
      active = false;
    };
  }, [open]);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.getNotifications({ limit: 25 }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Always fetch fresh notifications whenever the dropdown is opened
  useEffect(() => {
    if (open) {
      void refetch();
    }
  }, [open, refetch]);

  // Immediately refresh the bell list & badge whenever a Web Push arrives
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PRINTFLOW_PUSH_RECEIVED') {
        void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      }
    };
    navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
    };
  }, [queryClient]);

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: () => api.markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteNotification(id),
    onMutate: async (id: string) => {
      setPushFeedback(null);
      await queryClient.cancelQueries({ queryKey: ['notifications'] });
      const previous = queryClient.getQueryData<typeof data>(['notifications']);
      if (previous) {
        const target = previous.items.find((n) => n.id === id);
        queryClient.setQueryData(['notifications'], {
          ...previous,
          items: previous.items.filter((n) => n.id !== id),
          total: Math.max(0, previous.total - 1),
          unreadCount:
            target && !target.isRead
              ? Math.max(0, previous.unreadCount - 1)
              : previous.unreadCount,
        });
      }
      return { previous };
    },
    onError: (err: any, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['notifications'], context.previous);
      }
      setPushFeedback({
        tone: 'error',
        text: err?.message || 'सूचना हटाउन सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const clearAllMutation = useMutation({
    mutationFn: () => api.clearAllNotifications(),
    onMutate: async () => {
      setPushFeedback(null);
      await queryClient.cancelQueries({ queryKey: ['notifications'] });
      const previous = queryClient.getQueryData<typeof data>(['notifications']);
      if (previous) {
        queryClient.setQueryData(['notifications'], {
          ...previous,
          items: [],
          total: 0,
          unreadCount: 0,
        });
      }
      return { previous };
    },
    onError: (err: any, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['notifications'], context.previous);
      }
      setPushFeedback({
        tone: 'error',
        text: err?.message || 'सूचनाहरू हटाउन सकिएन।',
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const items = data?.items || [];
  const unreadCount = data?.unreadCount || 0;

  const handleItemClick = (item: NotificationItem) => {
    if (!item.isRead) {
      markReadMutation.mutate(item.id);
    }
    setOpen(false);
    if (item.actionUrl) {
      navigate(item.actionUrl);
    } else if (item.orderId) {
      navigate(`/orders/${item.orderId}`);
    }
  };

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const result = await subscribeToWebPush();
      if (result.ok) {
        setPushSubscribed(true);
        setPushFeedback({ tone: 'ok', text: 'सूचना सफलतापूर्वक सक्रिय भयो।' });
      } else {
        setPushFeedback({ tone: 'error', text: result.reason || 'सूचना सक्रिय गर्न सकिएन।' });
      }
    } catch (err: any) {
      setPushFeedback({ tone: 'error', text: err?.message || 'सूचना सक्रिय गर्न सकिएन।' });
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setPushFeedback(null);
    try {
      await unsubscribeFromWebPush();
      setPushSubscribed(false);
      setPushFeedback({ tone: 'ok', text: 'यो डिभाइसको पुश सूचना बन्द गरियो।' });
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <div ref={anchorRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="सूचनाहरू"
        className="relative flex h-10 w-10 items-center justify-center rounded-none text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnchoredDropdown
        anchorRef={anchorRef}
        open={open}
        onClose={closeMenu}
        width={360}
        maxHeight={490}
        align="end"
      >
        <div className="flex min-h-0 flex-1 flex-col bg-white">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-stone-900">सूचनाहरू</h3>
              <p className="text-[11px] text-stone-500">
                {unreadCount > 0 ? `${unreadCount} नपढिएका सूचना` : 'सबै सूचना पढिएका छन्'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllReadMutation.mutate()}
                  disabled={markAllReadMutation.isPending}
                  className="flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-teal-700 transition-colors hover:bg-teal-50 disabled:opacity-50"
                >
                  <CheckCheck size={13} />
                  सबै पढियो
                </button>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={() => clearAllMutation.mutate()}
                  disabled={clearAllMutation.isPending}
                  title="सबै सूचना हटाउनुहोस्"
                  className="flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 size={12} />
                  सबै हटाउनुहोस्
                </button>
              )}
            </div>
          </div>

          {/* Push status / controls */}
          <div className="border-b border-stone-100 bg-stone-50 px-4 py-2.5">
            {supportState === 'ios-needs-pwa' ? (
              <div className="flex items-start gap-2 text-[11px] text-amber-800">
                <Smartphone size={14} className="mt-0.5 shrink-0 text-amber-600" />
                <p>
                  iPhone मा सूचना पाउन Safari को <strong>Share → Add to Home Screen</strong> बाट एप इन्स्टल गर्नुहोस्।
                </p>
              </div>
            ) : pushSubscribed ? (
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                  <BellRing size={13} />
                  पुश सूचना सक्रिय छ
                </span>
                <button
                  type="button"
                  onClick={handleDisablePush}
                  disabled={pushBusy}
                  className="flex items-center gap-1 rounded border border-stone-200 bg-white px-2 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                >
                  <BellOff size={10} />
                  बन्द
                </button>
              </div>
            ) : permission === 'denied' ? (
              <p className="text-[11px] text-rose-700">
                ब्राउजरमा सूचना अवरुद्ध (Blocked) छ। ठेगाना बारको सेटिङबाट अनुमति खोल्नुहोस्।
              </p>
            ) : supportState === 'supported' ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-stone-600">मोबाइल / ब्राउजर सूचना पाउनुहोस्</span>
                <button
                  type="button"
                  onClick={handleEnablePush}
                  disabled={pushBusy}
                  className="flex items-center gap-1 rounded bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50"
                >
                  {pushBusy ? <Loader2 size={12} className="animate-spin" /> : <BellRing size={12} />}
                  सक्रिय गर्नुहोस्
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-stone-500">
                इन-एप सूचनाहरू सक्रिय छन् (यो डिभाइस/कनेक्सनमा वेब पुश उपलब्ध छैन)।
              </p>
            )}
            {pushFeedback && (
              <p
                className={`mt-1.5 text-[11px] font-medium ${
                  pushFeedback.tone === 'ok' ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {pushFeedback.text}
              </p>
            )}
          </div>

          {/* List */}
          <div className="min-h-0 flex-1 divide-y divide-stone-100 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-10 text-stone-400">
                <Loader2 size={18} className="animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <Bell size={24} className="mx-auto mb-2 text-stone-300" />
                <p className="text-xs font-medium text-stone-500">अहिले कुनै सूचना छैन।</p>
              </div>
            ) : (
              items.map((item) => (
                <SwipeableNotificationRow
                  key={item.id}
                  item={item}
                  onSelect={handleItemClick}
                  onDelete={(id) => deleteMutation.mutate(id)}
                  deleting={deleteMutation.isPending && deleteMutation.variables === item.id}
                />
              ))
            )}
          </div>
        </div>
      </AnchoredDropdown>
    </div>
  );
};
