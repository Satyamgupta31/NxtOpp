import { Router } from 'express';
import { NotificationsController } from './notifications.controller';
import { authenticate } from '../../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/unread-count', NotificationsController.getUnreadCount);
router.get('/', NotificationsController.getNotifications);
router.patch('/:id/read', NotificationsController.markAsRead);
router.post('/mark-all-read', NotificationsController.markAllAsRead);
router.delete('/:id', NotificationsController.deleteNotification);

export const notificationsRoutes = router;

