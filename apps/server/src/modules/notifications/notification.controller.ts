import { Request, Response } from 'express';
import { sendError, sendSuccess } from '../common/response.util';
import { notificationService } from './notification.service';

export class NotificationController {
  public async getNotifications(req: Request, res: Response) {
    try {
      if (!req.user) return sendError(res, 'Authentication required', 401);
      const limit = req.query.limit ? Number(req.query.limit) : 30;
      const offset = req.query.offset ? Number(req.query.offset) : 0;
      const unreadOnly = req.query.unreadOnly === 'true';

      const data = await notificationService.listForUser(req.user.id, {
        limit,
        offset,
        unreadOnly,
      });
      return sendSuccess(res, data);
    } catch (err: any) {
      return sendError(res, err?.message || 'Failed to fetch notifications', 500);
    }
  }

  public async getUnreadCount(req: Request, res: Response) {
    try {
      if (!req.user) return sendError(res, 'Authentication required', 401);
      const unreadCount = await notificationService.getUnreadCount(req.user.id);
      return sendSuccess(res, { unreadCount });
    } catch (err: any) {
      return sendError(res, err?.message || 'Failed to fetch unread count', 500);
    }
  }

  public async markAsRead(req: Request, res: Response) {
    try {
      if (!req.user) return sendError(res, 'Authentication required', 401);
      const updated = await notificationService.markAsRead(req.user.id, req.params.id);
      if (!updated) return sendError(res, 'Notification not found', 404);
      return sendSuccess(res, updated);
    } catch (err: any) {
      return sendError(res, err?.message || 'Failed to mark notification as read', 500);
    }
  }

  public async markAllAsRead(req: Request, res: Response) {
    try {
      if (!req.user) return sendError(res, 'Authentication required', 401);
      const updatedCount = await notificationService.markAllAsRead(req.user.id);
      return sendSuccess(res, { updatedCount });
    } catch (err: any) {
      return sendError(res, err?.message || 'Failed to mark notifications as read', 500);
    }
  }

  public async deleteNotification(req: Request, res: Response) {
    try {
      if (!req.user) return sendError(res, 'Authentication required', 401);
      const deleted = await notificationService.deleteNotification(req.user.id, req.params.id);
      if (!deleted) return sendError(res, 'Notification not found', 404);
      return sendSuccess(res, { deleted: true });
    } catch (err: any) {
      return sendError(res, err?.message || 'Failed to delete notification', 500);
    }
  }

  public async clearAllNotifications(req: Request, res: Response) {
    try {
      if (!req.user) return sendError(res, 'Authentication required', 401);
      const deletedCount = await notificationService.clearAllForUser(req.user.id);
      return sendSuccess(res, { deletedCount });
    } catch (err: any) {
      return sendError(res, err?.message || 'Failed to clear notifications', 500);
    }
  }

  public getVapidPublicKey(_req: Request, res: Response) {
    return sendSuccess(res, notificationService.getVapidPublicKey());
  }

  public async subscribePush(req: Request, res: Response) {
    try {
      if (!req.user) return sendError(res, 'Authentication required', 401);
      const { endpoint, keys } = req.body || {};
      const userAgent = req.headers['user-agent'] || undefined;

      const subscription = await notificationService.saveSubscription(req.user.id, {
        endpoint,
        keys,
        userAgent,
      });
      return sendSuccess(res, { id: subscription.id, active: subscription.isActive }, 'Push subscription saved');
    } catch (err: any) {
      return sendError(res, err?.message || 'Failed to save push subscription', 400);
    }
  }

  public async unsubscribePush(req: Request, res: Response) {
    try {
      if (!req.user) return sendError(res, 'Authentication required', 401);
      const { endpoint } = req.body || {};
      const removed = await notificationService.removeSubscription(req.user.id, endpoint);
      return sendSuccess(res, { removed });
    } catch (err: any) {
      return sendError(res, err?.message || 'Failed to remove push subscription', 400);
    }
  }
}

export const notificationController = new NotificationController();
