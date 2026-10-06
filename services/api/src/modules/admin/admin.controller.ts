import { Request, Response, NextFunction } from 'express';
import { AdminService } from './admin.service';

export class AdminController {
  static async getDashboardStats(_req: Request, res: Response, next: NextFunction) {
    try {
      const stats = await AdminService.getDashboardStats();
      res.status(200).json({
        success: true,
        data: stats
      });
    } catch (error) {
      next(error);
    }
  }

  static async getUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const users = await AdminService.getUsers(req.query as any);
      res.status(200).json(users);
    } catch (error) {
      next(error);
    }
  }

  static async updateUserStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AdminService.updateUserStatus(
        req.user!.id,
        req.params.id,
        req.body.status
      );
      res.status(200).json({
        success: true,
        data: user
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateUserRole(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AdminService.updateUserRole(
        req.user!.id,
        req.params.id,
        req.body.role
      );
      res.status(200).json({
        success: true,
        data: user
      });
    } catch (error) {
      next(error);
    }
  }

  static async getAmbassadors(_req: Request, res: Response, next: NextFunction) {
    try {
      const ambassadors = await AdminService.getAmbassadors();
      res.status(200).json({
        success: true,
        data: ambassadors
      });
    } catch (error) {
      next(error);
    }
  }

  static async approveAmbassador(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.approveAmbassador(req.user!.id, req.params.id);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async revokeAmbassador(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.revokeAmbassador(req.user!.id, req.params.id);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async getPosts(req: Request, res: Response, next: NextFunction) {
    try {
      const posts = await AdminService.getAllPosts(req.query as any);
      res.status(200).json(posts);
    } catch (error) {
      next(error);
    }
  }

  static async overridePostStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const post = await AdminService.overridePostStatus(
        req.user!.id,
        req.params.id,
        {
          status: req.body.status,
          reason: req.body.reason
        }
      );
      res.status(200).json({
        success: true,
        data: post
      });
    } catch (error) {
      next(error);
    }
  }

  static async getAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const logs = await AdminService.getAuditLogs(req.query as any);
      res.status(200).json(logs);
    } catch (error) {
      next(error);
    }
  }

  static async resolveReport(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.resolveReport(req.user!.id, req.params.id, req.body);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
}
