import { Request, Response, NextFunction } from 'express';
import { UserRole, AppPermission, AuditAction } from '@nxtopp/shared';
import { AppError } from './error';
import { RbacService } from '../modules/rbac/rbac.service';
import { logAuditEvent } from '../lib/audit';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action')
      );
    }

    next();
  };
}

export const requireAdmin = requireRole(UserRole.ADMIN, UserRole.SUPER_ADMIN);
export const requireAmbassador = requireRole(UserRole.AMBASSADOR, UserRole.ADMIN, UserRole.SUPER_ADMIN);

/**
 * Enforces that the authenticated user possesses the specified granular permission.
 * Resolves current server-side effective permissions on every check.
 */
export function requirePermission(permission: AppPermission | string) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    try {
      const effective = await RbacService.getEffectivePermissions(req.user.id);
      req.user.isSuperAdmin = effective.isSuperAdmin;

      if (!RbacService.hasPermission(effective, permission)) {
        await logAuditEvent({
          actorId: req.user.id,
          action: AuditAction.PERMISSION_DENIED,
          entityType: 'Permission',
          entityId: String(permission),
          metadata: { path: req.originalUrl, method: req.method }
        });

        return next(
          new AppError(
            403,
            'FORBIDDEN',
            `You do not have the required permission (${permission}) to perform this action`
          )
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Enforces that the user has at least one of the specified permissions.
 */
export function requireAnyPermission(...permissions: (AppPermission | string)[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }

    try {
      const effective = await RbacService.getEffectivePermissions(req.user.id);
      req.user.isSuperAdmin = effective.isSuperAdmin;

      const hasAny = permissions.some((p) => RbacService.hasPermission(effective, p));
      if (!hasAny) {
        await logAuditEvent({
          actorId: req.user.id,
          action: AuditAction.PERMISSION_DENIED,
          entityType: 'Permission',
          entityId: permissions.join(','),
          metadata: { path: req.originalUrl, method: req.method }
        });

        return next(
          new AppError(
            403,
            'FORBIDDEN',
            `You do not have any of the required permissions to perform this action`
          )
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}


