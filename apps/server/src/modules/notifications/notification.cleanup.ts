import { env } from '../../config/env.config';
import { notificationService } from './notification.service';

let cleanupTimer: NodeJS.Timeout | null = null;

export function startNotificationCleanupScheduler(): void {
  if (!env.notifications.cleanupEnabled) {
    console.log('ℹ️ [Notifications] Read-notification cleanup scheduler is disabled.');
    return;
  }

  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }

  const intervalMs = env.notifications.cleanupIntervalHours * 60 * 60 * 1000;

  // Run an initial cleanup shortly after server boot
  setTimeout(() => {
    void notificationService.cleanupReadNotifications();
  }, 15_000).unref();

  cleanupTimer = setInterval(() => {
    void notificationService.cleanupReadNotifications();
  }, intervalMs);
  cleanupTimer.unref();

  console.log(
    `🧹 [Notifications] Cleanup scheduled every ${env.notifications.cleanupIntervalHours}h (retention: ${env.notifications.readRetentionDays}d for read notifications).`
  );
}
