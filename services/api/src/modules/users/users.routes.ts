import { Router } from 'express';
import { UsersController } from './users.controller';
import { authenticate } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { updateProfileSchema, applyAmbassadorSchema } from '@nxtopp/shared';

const router = Router();

router.get('/me', authenticate, UsersController.getMe);
router.patch('/me', authenticate, validateBody(updateProfileSchema), UsersController.updateMe);
router.get('/me/saved', authenticate, UsersController.getSaved);
router.get('/me/submissions', authenticate, UsersController.getSubmissions);
router.post('/me/apply-ambassador', authenticate, validateBody(applyAmbassadorSchema), UsersController.applyAmbassador);

export const usersRoutes = router;

