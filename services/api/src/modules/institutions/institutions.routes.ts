import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../lib/prisma';
import { authenticate } from '../../middleware/auth';
import { requireAdmin } from '../../middleware/rbac';
import { validateBody } from '../../middleware/validate';
import { createInstitutionSchema, AuditAction } from '@nxtopp/shared';
import { logAuditEvent } from '../../lib/audit';

const router = Router();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const institutions = await prisma.institution.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { name: 'asc' }
    });

    res.status(200).json({
      success: true,
      data: institutions.map((i) => ({
        ...i,
        createdAt: i.createdAt.toISOString()
      }))
    });
  } catch (error) {
    next(error);
  }
});

router.post(
  '/',
  authenticate,
  requireAdmin,
  validateBody(createInstitutionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, domain, location } = req.body;
      const institution = await prisma.institution.create({
        data: {
          name: name.trim(),
          domain: domain?.trim().toLowerCase() || null,
          location: location?.trim() || null,
          status: 'ACTIVE'
        }
      });

      await logAuditEvent({
        actorId: req.user!.id,
        action: AuditAction.ADMIN_CREATED_INSTITUTION,
        entityType: 'Institution',
        entityId: institution.id,
        metadata: { name: institution.name }
      });

      res.status(201).json({
        success: true,
        data: institution
      });
    } catch (error) {
      next(error);
    }
  }
);

export const institutionsRoutes = router;
