import { Router } from 'express';
import { notificationController } from './notification.controller';

const router = Router();

router.get('/', (req, res) => notificationController.getNotifications(req, res));
router.delete('/', (req, res) => notificationController.clearAllNotifications(req, res));
router.get('/unread-count', (req, res) => notificationController.getUnreadCount(req, res));
router.patch('/read-all', (req, res) => notificationController.markAllAsRead(req, res));
router.patch('/:id/read', (req, res) => notificationController.markAsRead(req, res));
router.delete('/:id', (req, res) => notificationController.deleteNotification(req, res));

router.get('/push/vapid-public-key', (req, res) => notificationController.getVapidPublicKey(req, res));
router.post('/push/subscribe', (req, res) => notificationController.subscribePush(req, res));
router.delete('/push/unsubscribe', (req, res) => notificationController.unsubscribePush(req, res));

export const notificationsRouter = router;
