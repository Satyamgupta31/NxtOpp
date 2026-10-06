import { Request, Response, NextFunction } from 'express';
import { UsersService } from './users.service';

export class UsersController {
  static async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await UsersService.getUserById(req.user!.id);
      res.status(200).json({
        success: true,
        data: user
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateMe(req: Request, res: Response, next: NextFunction) {
    try {
      const updated = await UsersService.updateProfile(req.user!.id, req.body);
      res.status(200).json({
        success: true,
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  static async getSaved(req: Request, res: Response, next: NextFunction) {
    try {
      const saved = await UsersService.getSavedPosts(req.user!.id);
      res.status(200).json({
        success: true,
        data: saved
      });
    } catch (error) {
      next(error);
    }
  }

  static async getSubmissions(req: Request, res: Response, next: NextFunction) {
    try {
      const submissions = await UsersService.getUserSubmissions(req.user!.id);
      res.status(200).json({
        success: true,
        data: submissions
      });
    } catch (error) {
      next(error);
    }
  }

  static async applyAmbassador(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await UsersService.applyAmbassador(req.user!.id, req.body);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }
}

