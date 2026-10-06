import { Router } from 'express';
import { authRoutes } from './modules/auth/auth.routes';
import { usersRoutes } from './modules/users/users.routes';
import { postsRoutes } from './modules/posts/posts.routes';
import { ambassadorRoutes } from './modules/ambassador/ambassador.routes';
import { adminRoutes } from './modules/admin/admin.routes';
import { notificationsRoutes } from './modules/notifications/notifications.routes';
import { categoriesRoutes } from './modules/categories/categories.routes';
import { institutionsRoutes } from './modules/institutions/institutions.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/', usersRoutes);
router.use('/posts', postsRoutes);
router.use('/ambassador', ambassadorRoutes);
router.use('/admin', adminRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/categories', categoriesRoutes);
router.use('/institutions', institutionsRoutes);

export const apiRouter = router;

