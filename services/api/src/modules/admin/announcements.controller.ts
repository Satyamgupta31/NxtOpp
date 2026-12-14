import { Request, Response, NextFunction } from 'express';
import { AnnouncementsService } from './announcements.service';
import { isEmailDeliveryConfigured } from '../auth/email-delivery';
import { env } from '../../config/env';

export class AnnouncementsController {
  static async getEmailConfigStatus(_req: Request, res: Response, next: NextFunction) {
    try {
      const configured = isEmailDeliveryConfigured();
      res.status(200).json({
        success: true,
        data: {
          configured,
          deliveryEnabled: env.email.deliveryEnabled,
          host: env.email.host,
          port: env.email.port,
          secure: env.email.secure,
          from: env.email.from || null,
          hasCredentials: Boolean(env.email.user && env.email.password)
        }
      });
    } catch (error) {
      next(error);
    }
  }

  static async previewAnnouncement(req: Request, res: Response, next: NextFunction) {
    try {
      const preview = await AnnouncementsService.previewAnnouncement(req.user!.id, req.body);
      res.status(200).json({
        success: true,
        data: preview
      });
    } catch (error) {
      next(error);
    }
  }

  static async sendAnnouncement(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AnnouncementsService.sendAnnouncement(req.user!.id, req.body);
      res.status(201).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async getHistory(req: Request, res: Response, next: NextFunction) {
    try {
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const result = await AnnouncementsService.getAnnouncementsHistory(page, limit);
      res.status(200).json({
        success: true,
        data: result.history,
        meta: result.meta
      });
    } catch (error) {
      next(error);
    }
  }

  static async getDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const details = await AnnouncementsService.getAnnouncementDetails(req.params.id);
      res.status(200).json({
        success: true,
        data: details
      });
    } catch (error) {
      next(error);
    }
  }
}

