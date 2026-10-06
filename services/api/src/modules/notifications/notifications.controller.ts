import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma';

export class NotificationsController {
  static async getNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const notifications = await prisma.notification.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: 'desc' },
        take: 30
      });

      res.status(200).json({
        success: true,
        data: notifications.map((n) => ({
          ...n,
          createdAt: n.createdAt.toISOString(),
          readAt: n.readAt ? n.readAt.toISOString() : null
        }))
      });
    } catch (error) {
      next(error);
    }
  }

  static async markAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      await prisma.notification.updateMany({
        where: { id: req.params.id, userId: req.user!.id },
        data: { readAt: new Date() }
      });

      res.status(200).json({
        success: true,
        data: { message: 'Notification marked as read' }
      });
    } catch (error) {
      next(error);
    }
  }

  static async markAllAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      await prisma.notification.updateMany({
        where: { userId: req.user!.id, readAt: null },
        data: { readAt: new Date() }
      });

      res.status(200).json({
        success: true,
        data: { message: 'All notifications marked as read' }
      });
    } catch (error) {
      next(error);
    }
  }
}

