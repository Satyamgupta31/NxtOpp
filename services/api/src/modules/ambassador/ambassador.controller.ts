import { Request, Response, NextFunction } from 'express';
import { AmbassadorService } from './ambassador.service';

export class AmbassadorController {
  static async getReviewQueue(_req: Request, res: Response, next: NextFunction) {
    try {
      const queue = await AmbassadorService.getReviewQueue();
      res.status(200).json({
        success: true,
        data: queue
      });
    } catch (error) {
      next(error);
    }
  }

  static async getSubmissionDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const details = await AmbassadorService.getSubmissionDetails(req.params.id);
      res.status(200).json({
        success: true,
        data: details
      });
    } catch (error) {
      next(error);
    }
  }

  static async approveSubmission(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AmbassadorService.approveSubmission(
        req.user!.id,
        req.params.id,
        req.body
      );
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async rejectSubmission(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AmbassadorService.rejectSubmission(
        req.user!.id,
        req.params.id,
        { comments: req.body.comments || req.body.reason }
      );
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async requestChanges(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AmbassadorService.requestChanges(
        req.user!.id,
        req.params.id,
        { comments: req.body.comments }
      );
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async getUpdateRequests(req: Request, res: Response, next: NextFunction) {
    try {
      const requests = await AmbassadorService.getUpdateRequests();
      res.status(200).json({
        success: true,
        data: requests
      });
    } catch (error) {
      next(error);
    }
  }

  static async reviewUpdate(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AmbassadorService.reviewUpdateSuggestion(
        req.user!.id,
        req.params.id,
        req.body
      );
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async getReports(req: Request, res: Response, next: NextFunction) {
    try {
      const reports = await AmbassadorService.getReports();
      res.status(200).json({
        success: true,
        data: reports
      });
    } catch (error) {
      next(error);
    }
  }

  static async getMyReviews(req: Request, res: Response, next: NextFunction) {
    try {
      const history = await AmbassadorService.getMyReviews(req.user!.id);
      res.status(200).json({
        success: true,
        data: history
      });
    } catch (error) {
      next(error);
    }
  }
}
