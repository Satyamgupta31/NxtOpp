import { Router } from 'express';
import { PostsController } from './posts.controller';
import { authenticate, optionalAuthenticate } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import {
  discoveryPostSchema,
  updatePostSchema,
  createReportSchema,
  createUpdateSuggestionSchema,
  queryPostsSchema,
  queryRecommendationsSchema
} from '@nxtopp/shared';

const router = Router();

router.get('/', optionalAuthenticate, validateQuery(queryPostsSchema), PostsController.getPosts);
router.get('/recommendations', authenticate, validateQuery(queryRecommendationsSchema), PostsController.getRecommendations);
router.get('/:id', optionalAuthenticate, PostsController.getPostById);

router.post('/check-duplicate', authenticate, PostsController.checkDuplicate);
router.post('/', authenticate, validateBody(discoveryPostSchema), PostsController.submitPost);
router.patch('/:id', authenticate, validateBody(updatePostSchema), PostsController.updatePost);

router.post('/:id/save', authenticate, PostsController.savePost);
router.delete('/:id/save', authenticate, PostsController.unsavePost);

router.post('/:id/report', authenticate, validateBody(createReportSchema), PostsController.reportPost);
router.post('/:id/update-suggestion', authenticate, validateBody(createUpdateSuggestionSchema), PostsController.suggestUpdate);

export const postsRoutes = router;
