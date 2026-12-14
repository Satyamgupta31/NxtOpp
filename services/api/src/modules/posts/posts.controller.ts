import { Request, Response, NextFunction } from 'express';
import { DiscoveryPostDto, PaginatedResponse } from '@nxtopp/shared';
import { PostsService } from './posts.service';
import { RecommendationsService } from '../recommendations/recommendations.service';

export class PostsController {
  static async getRecommendations(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await RecommendationsService.getPersonalizedFeed(
        req.user!.id,
        req.query as any
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async getPosts(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await PostsService.getPosts(
        req.query as any,
        req.user?.id,
        req.user?.role as any
      );
      const response: PaginatedResponse<DiscoveryPostDto> = {
        success: true,
        data: result.posts,
        meta: result.meta
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  }

  static async getPostById(req: Request, res: Response, next: NextFunction) {
    try {
      const post = await PostsService.getPostById(
        req.params.id,
        req.user?.id,
        req.user?.role as any
      );
      res.status(200).json({
        success: true,
        data: post
      });
    } catch (error) {
      next(error);
    }
  }

  static async checkDuplicate(req: Request, res: Response, next: NextFunction) {
    try {
      const duplicateResult = await PostsService.checkDuplicate(req.body);
      res.status(200).json({
        success: true,
        data: duplicateResult
      });
    } catch (error) {
      next(error);
    }
  }

  static async submitPost(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await PostsService.createPost(req.user!.id, req.body);
      res.status(201).json({
        success: true,
        data: result.post,
        duplicateWarning: result.duplicateWarning
      });
    } catch (error) {
      next(error);
    }
  }

  static async updatePost(req: Request, res: Response, next: NextFunction) {
    try {
      const post = await PostsService.updateSubmission(
        req.user!.id,
        req.params.id,
        req.body,
        req.user!.role
      );
      res.status(200).json({
        success: true,
        data: post
      });
    } catch (error) {
      next(error);
    }
  }

  static async savePost(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await PostsService.savePost(req.user!.id, req.params.id);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async unsavePost(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await PostsService.unsavePost(req.user!.id, req.params.id);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async reportPost(req: Request, res: Response, next: NextFunction) {
    try {
      const report = await PostsService.reportPost(req.user!.id, req.params.id, req.body);
      res.status(201).json({
        success: true,
        data: report
      });
    } catch (error) {
      next(error);
    }
  }

  static async suggestUpdate(req: Request, res: Response, next: NextFunction) {
    try {
      const suggestion = await PostsService.suggestUpdate(req.user!.id, req.params.id, req.body);
      res.status(201).json({
        success: true,
        data: suggestion
      });
    } catch (error) {
      next(error);
    }
  }
}
