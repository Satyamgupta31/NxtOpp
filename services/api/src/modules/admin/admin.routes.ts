import { Router } from 'express';
import { AdminController } from './admin.controller';
import { authenticate } from '../../middleware/auth';
import { requireAdmin } from '../../middleware/rbac';
import { validateBody, validateQuery } from '../../middleware/validate';
import { resolveReportSchema, queryPostsSchema } from '@nxtopp/shared';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/dashboard-stats', AdminController.getDashboardStats);

router.get('/users', AdminController.getUsers);
router.patch('/users/:id/status', AdminController.updateUserStatus);
router.patch('/users/:id/role', AdminController.updateUserRole);

router.get('/ambassadors', AdminController.getAmbassadors);
router.post('/ambassadors/:id/approve', AdminController.approveAmbassador);
router.post('/ambassadors/:id/revoke', AdminController.revokeAmbassador);

router.get('/posts', validateQuery(queryPostsSchema), AdminController.getPosts);
router.patch('/posts/:id/status', AdminController.overridePostStatus);

router.get('/audit-logs', AdminController.getAuditLogs);

router.post('/reports/:id/resolve', validateBody(resolveReportSchema), AdminController.resolveReport);

export const adminRoutes = router;

