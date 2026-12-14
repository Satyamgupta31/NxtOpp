import { Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma';

export class NotificationsController {
  static async getUnreadCount(req: Request, res: Response, next: NextFunction) {
    try {
      const unreadCount = await prisma.notification.count({
        where: { userId: req.user!.id, readAt: null }
      });

      res.status(200).json({
        success: true,
        data: { unreadCount }
      });
    } catch (error) {
      next(error);
    }
  }

  static async getNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 30));
      const unreadOnly = req.query.unreadOnly === 'true' || req.query.unreadOnly === '1';
      const skip = (page - 1) * limit;

      const where = {
        userId: req.user!.id,
        ...(unreadOnly ? { readAt: null } : {})
      };

      const [total, unreadCount, notifications] = await Promise.all([
        prisma.notification.count({ where }),
        prisma.notification.count({ where: { userId: req.user!.id, readAt: null } }),
        prisma.notification.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        })
      ]);

      res.status(200).json({
        success: true,
        data: notifications.map((n) => ({
          ...n,
          createdAt: n.createdAt.toISOString(),
          readAt: n.readAt ? n.readAt.toISOString() : null
        })),
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
          unreadCount
        }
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

      const unreadCount = await prisma.notification.count({
        where: { userId: req.user!.id, readAt: null }
      });

      res.status(200).json({
        success: true,
        data: {
          message: 'Notification marked as read',
          unreadCount
        }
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
        data: {
          message: 'All notifications marked as read',
          unreadCount: 0
        }
      });
    } catch (error) {
      next(error);
    }
  }

  static async deleteNotification(req: Request, res: Response, next: NextFunction) {
    try {
      await prisma.notification.deleteMany({
        where: { id: req.params.id, userId: req.user!.id }
      });

      const unreadCount = await prisma.notification.count({
        where: { userId: req.user!.id, readAt: null }
      });

      res.status(200).json({
        success: true,
        data: {
          message: 'Notification deleted',
          unreadCount
        }
      });
    } catch (error) {
      next(error);
    }
  }
}

