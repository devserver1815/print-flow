import * as webPush from 'web-push';
import { In, LessThan } from 'typeorm';
import { AppDataSource, isDatabaseConnected } from '../../database/data-source';
import { env } from '../../config/env.config';
import { EmployeeEntity } from '../payroll/employee.entity';
import { DepartmentEntity } from '../settings/department.entity';
import { OrderActivityEntity } from '../print-ops/order-activity.entity';
import { NotificationEntity, NotificationType } from './notification.entity';
import { PushSubscriptionEntity } from './push-subscription.entity';

export interface NotificationPayload {
  type: NotificationType;
  title: string;
  message: string;
  orderId?: string | null;
  actionUrl?: string | null;
  departmentCode?: string | null;
  metadata?: Record<string, any> | null;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
}

const isPushConfigured = (): boolean =>
  env.webPush.enabled &&
  Boolean(env.webPush.publicKey) &&
  Boolean(env.webPush.privateKey) &&
  Boolean(env.webPush.subject);

let vapidInitialized = false;

function ensureVapidConfigured(): boolean {
  if (!isPushConfigured()) return false;
  if (!vapidInitialized) {
    try {
      webPush.setVapidDetails(
        env.webPush.subject,
        env.webPush.publicKey,
        env.webPush.privateKey
      );
      vapidInitialized = true;
    } catch (err: any) {
      console.error('⚠️ [WebPush] Invalid VAPID configuration:', err?.message || err);
      return false;
    }
  }
  return true;
}

export class NotificationService {
  public getVapidPublicKey(): { enabled: boolean; publicKey: string | null } {
    const enabled = ensureVapidConfigured();
    return {
      enabled,
      publicKey: enabled ? env.webPush.publicKey : null,
    };
  }

  public async listForUser(
    userId: string,
    options?: { limit?: number; offset?: number; unreadOnly?: boolean }
  ): Promise<{ items: NotificationEntity[]; unreadCount: number; total: number }> {
    if (!isDatabaseConnected) return { items: [], unreadCount: 0, total: 0 };

    const repo = AppDataSource.getRepository(NotificationEntity);
    const limit = Math.min(Math.max(options?.limit ?? 30, 1), 100);
    const offset = Math.max(options?.offset ?? 0, 0);

    const whereClause: any = { recipientUserId: userId };
    if (options?.unreadOnly) {
      whereClause.isRead = false;
    }

    const [items, total] = await repo.findAndCount({
      where: whereClause,
      order: { createdAt: 'DESC' },
      take: limit,
      skip: offset,
    });

    const unreadCount = await repo.count({
      where: { recipientUserId: userId, isRead: false },
    });

    return { items, unreadCount, total };
  }

  public async getUnreadCount(userId: string): Promise<number> {
    if (!isDatabaseConnected) return 0;
    return AppDataSource.getRepository(NotificationEntity).count({
      where: { recipientUserId: userId, isRead: false },
    });
  }

  public async markAsRead(userId: string, notificationId: string): Promise<NotificationEntity | null> {
    if (!isDatabaseConnected) return null;
    const repo = AppDataSource.getRepository(NotificationEntity);
    const notification = await repo.findOne({
      where: { id: notificationId, recipientUserId: userId },
    });
    if (!notification) return null;
    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await repo.save(notification);
    }
    return notification;
  }

  public async markAllAsRead(userId: string): Promise<number> {
    if (!isDatabaseConnected) return 0;
    const result = await AppDataSource.getRepository(NotificationEntity)
      .createQueryBuilder()
      .update(NotificationEntity)
      .set({ isRead: true, readAt: () => 'NOW()' })
      .where('recipient_user_id = :userId AND is_read = false AND deleted_at IS NULL', { userId })
      .execute();
    return result.affected || 0;
  }

  public async deleteNotification(userId: string, notificationId: string): Promise<boolean> {
    if (!isDatabaseConnected) return false;
    const result = await AppDataSource.getRepository(NotificationEntity).delete({
      id: notificationId,
      recipientUserId: userId,
    });
    return (result.affected || 0) > 0;
  }

  public async clearAllForUser(userId: string): Promise<number> {
    if (!isDatabaseConnected) return 0;
    const result = await AppDataSource.getRepository(NotificationEntity).delete({
      recipientUserId: userId,
    });
    return result.affected || 0;
  }

  public async saveSubscription(
    userId: string,
    input: PushSubscriptionInput
  ): Promise<PushSubscriptionEntity> {
    if (!isDatabaseConnected) {
      throw new Error('Database connection is unavailable');
    }
    const endpoint = input.endpoint?.trim();
    const p256dh = input.keys?.p256dh?.trim();
    const auth = input.keys?.auth?.trim();

    if (!endpoint || !p256dh || !auth) {
      throw new Error('Invalid push subscription payload');
    }

    const repo = AppDataSource.getRepository(PushSubscriptionEntity);
    let existing = await repo.findOne({ where: { endpoint }, withDeleted: true });

    if (existing) {
      existing.userId = userId;
      existing.p256dh = p256dh;
      existing.auth = auth;
      existing.userAgent = input.userAgent?.slice(0, 255) || existing.userAgent || null;
      existing.isActive = true;
      existing.lastUsedAt = new Date();
      existing.deletedAt = undefined;
      return repo.save(existing);
    }

    const created = repo.create({
      userId,
      endpoint,
      p256dh,
      auth,
      userAgent: input.userAgent?.slice(0, 255) || null,
      isActive: true,
      lastUsedAt: new Date(),
    });
    return repo.save(created);
  }

  public async removeSubscription(userId: string, endpoint: string): Promise<boolean> {
    if (!isDatabaseConnected || !endpoint?.trim()) return false;
    const repo = AppDataSource.getRepository(PushSubscriptionEntity);
    const result = await repo.delete({ userId, endpoint: endpoint.trim() });
    return (result.affected || 0) > 0;
  }

  /**
   * Resolve active employee IDs belonging to a workflow department / required role.
   */
  public async resolveDepartmentRecipients(
    departmentCode?: string | null,
    requiredRole?: string | null
  ): Promise<string[]> {
    if (!isDatabaseConnected || (!departmentCode && !requiredRole)) return [];

    const employeeRepo = AppDataSource.getRepository(EmployeeEntity);
    const departmentRepo = AppDataSource.getRepository(DepartmentEntity);
    const recipientIds = new Set<string>();

    let department: DepartmentEntity | null = null;
    if (departmentCode) {
      department = await departmentRepo.findOne({ where: { code: departmentCode } });
      if (department?.headUserId) {
        recipientIds.add(department.headUserId);
      }
    }

    const qb = employeeRepo
      .createQueryBuilder('emp')
      .leftJoinAndSelect('emp.department', 'dept')
      .leftJoinAndSelect('emp.roleRecord', 'roleRec')
      .where('emp.is_active = true');

    const conditions: string[] = [];
    const params: Record<string, any> = {};

    if (departmentCode) {
      conditions.push('dept.code = :deptCode');
      params.deptCode = departmentCode;
      conditions.push('emp.role = :deptCode');
      conditions.push('roleRec.code = :deptCode');
    }
    if (requiredRole) {
      conditions.push('emp.role = :requiredRole');
      conditions.push('roleRec.code = :requiredRole');
      params.requiredRole = requiredRole;
    }

    if (conditions.length > 0) {
      qb.andWhere(`(${conditions.join(' OR ')})`, params);
      const employees = await qb.getMany();
      for (const emp of employees) {
        recipientIds.add(emp.id);
      }
    }

    return Array.from(recipientIds);
  }

  /**
   * Resolve active employees who should know about order completion:
   * - previous assignee
   * - current department head
   * - every user who created or assigned the order (from order_activities)
   * - all active admin users (via role or roleRecord.code)
   */
  public async resolveCompletionRecipients(
    departmentCode?: string | null,
    previousAssigneeId?: string | null,
    orderId?: string | null
  ): Promise<string[]> {
    if (!isDatabaseConnected) return [];

    const recipientIds = new Set<string>();
    if (previousAssigneeId) {
      recipientIds.add(previousAssigneeId);
    }

    if (departmentCode) {
      const dept = await AppDataSource.getRepository(DepartmentEntity).findOne({
        where: { code: departmentCode },
      });
      if (dept?.headUserId) {
        recipientIds.add(dept.headUserId);
      }
    }

    // Include whoever created the order or assigned the task
    if (orderId) {
      const activities = await AppDataSource.getRepository(OrderActivityEntity)
        .createQueryBuilder('act')
        .select(['act.actorUserId'])
        .where('act.order_id = :orderId', { orderId })
        .andWhere("act.activity_type IN ('task_assigned', 'order_created')")
        .andWhere('act.actor_user_id IS NOT NULL')
        .getMany();
      for (const act of activities) {
        if (act.actorUserId) {
          recipientIds.add(act.actorUserId);
        }
      }
    }

    // Include all active admins (both legacy role column and linked roleRecord)
    const admins = await AppDataSource.getRepository(EmployeeEntity)
      .createQueryBuilder('emp')
      .leftJoin('emp.roleRecord', 'roleRec')
      .select(['emp.id'])
      .where('emp.is_active = true')
      .andWhere("(emp.role = 'admin' OR roleRec.code = 'admin')")
      .getMany();
    for (const admin of admins) {
      recipientIds.add(admin.id);
    }

    return Array.from(recipientIds);
  }

  /**
   * Create in-app notifications and dispatch Web Push asynchronously.
   * Never throws to callers so primary workflow transactions remain unaffected.
   */
  public async notifyUsers(
    rawRecipientIds: Array<string | null | undefined>,
    payload: NotificationPayload,
    actorUserId?: string | null
  ): Promise<void> {
    if (!isDatabaseConnected) return;

    const recipientIds = Array.from(
      new Set(
        rawRecipientIds.filter(
          (id): id is string => Boolean(id) && id !== actorUserId
        )
      )
    );
    if (recipientIds.length === 0) return;

    try {
      const repo = AppDataSource.getRepository(NotificationEntity);
      const rows = recipientIds.map((recipientUserId) =>
        repo.create({
          recipientUserId,
          actorUserId: actorUserId || null,
          orderId: payload.orderId || null,
          type: payload.type,
          title: payload.title,
          message: payload.message,
          actionUrl: payload.actionUrl || (payload.orderId ? `/orders/${payload.orderId}` : '/orders'),
          departmentCode: payload.departmentCode || null,
          isRead: false,
          readAt: null,
          metadata: payload.metadata || null,
        })
      );
      await repo.save(rows);

      // Fire Web Push in the background without blocking caller
      void this.sendPushToUsers(recipientIds, payload);
    } catch (err: any) {
      console.error('⚠️ [Notifications] Failed to persist notifications:', err?.message || err);
    }
  }

  private async sendPushToUsers(
    userIds: string[],
    payload: NotificationPayload
  ): Promise<{ sent: number; failed: number }> {
    if (!ensureVapidConfigured() || userIds.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const subRepo = AppDataSource.getRepository(PushSubscriptionEntity);
    const subscriptions = await subRepo.find({
      where: { userId: In(userIds), isActive: true },
    });

    if (subscriptions.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const pushBody = JSON.stringify({
      title: payload.title,
      body: payload.message,
      url: payload.actionUrl || (payload.orderId ? `/orders/${payload.orderId}` : '/'),
      tag: payload.orderId ? `printflow-${payload.type}-${payload.orderId}` : `printflow-${payload.type}`,
      type: payload.type,
      timestamp: Date.now(),
    });

    let sent = 0;
    let failed = 0;

    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webPush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            pushBody,
            { TTL: 60 * 60 * 24 } // 24 hours TTL
          );
          sent += 1;
          sub.lastUsedAt = new Date();
          await subRepo.save(sub).catch(() => {});
        } catch (err: any) {
          failed += 1;
          const statusCode = err?.statusCode;
          // 404 or 410 means the browser/device unsubscribed or expired
          if (statusCode === 404 || statusCode === 410) {
            await subRepo.delete({ id: sub.id }).catch(() => {});
          } else {
            console.warn(`⚠️ [WebPush] Delivery failed (${statusCode || 'unknown'}):`, err?.message || err);
          }
        }
      })
    );

    return { sent, failed };
  }

  /**
   * Delete read notifications older than NOTIFICATION_READ_RETENTION_DAYS.
   */
  public async cleanupReadNotifications(): Promise<number> {
    if (!isDatabaseConnected || !env.notifications.cleanupEnabled) return 0;

    const retentionDays = env.notifications.readRetentionDays;
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    try {
      const repo = AppDataSource.getRepository(NotificationEntity);
      const result = await repo.delete({
        isRead: true,
        readAt: LessThan(cutoff),
      });
      const deleted = result.affected || 0;
      if (deleted > 0) {
        console.log(
          `🧹 [Notifications] Cleaned up ${deleted} read notification(s) older than ${retentionDays} day(s).`
        );
      }
      return deleted;
    } catch (err: any) {
      console.error('⚠️ [Notifications] Cleanup failed:', err?.message || err);
      return 0;
    }
  }
}

export const notificationService = new NotificationService();
