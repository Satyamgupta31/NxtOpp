import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@nxtopp/shared';
import { AppError } from './error';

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

export const requireAdmin = requireRole(UserRole.ADMIN);
export const requireAmbassador = requireRole(UserRole.AMBASSADOR, UserRole.ADMIN);

