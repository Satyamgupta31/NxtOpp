import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma';
import { authenticate } from '../../middleware/auth';
import { requireAdmin } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { createCategorySchema, AuditAction } from '@nxtopp/shared';
import { logAuditEvent } from '../../lib/audit';

const router = Router();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await prisma.category.findMany({
      include: {
        _count: {
          select: { posts: { where: { status: 'APPROVED' } } }
        }
      },
      orderBy: { name: 'asc' }
    });

    res.status(200).json({
      success: true,
      data: categories
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  authenticate,
  requireAdmin,
  validateBody(createCategorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, slug, icon, description } = req.body;
      const category = await prisma.category.create({
        data: {
          name: name.trim(),
          slug: slug.trim().toLowerCase(),
          icon: icon || null,
          description: description || null
        }
      });

      await logAuditEvent({
        actorId: req.user!.id,
        action: AuditAction.ADMIN_CREATED_CATEGORY,
        entityType: 'Category',
        entityId: category.id,
        metadata: { name: category.name, slug: category.slug }
      });

      res.status(201).json({
        success: true,
        data: category
      });
    } catch (error) {
      next(error);
    }
  }
);

export const categoriesRoutes = router;
