import { Request, Response, NextFunction } from 'express';
import { AdminService } from './admin.service';
import { RbacService } from '../rbac/rbac.service';
import { PERMISSION_CATALOG } from '@nxtopp/shared';

export class AdminController {
  static async getDashboardStats(_req: Request, res: Response, next: NextFunction) {
    try {
      const stats = await AdminService.getDashboardStats();
      res.status(200).json({
        success: true,
        data: stats
      });
    } catch (error) {
      next(error);
    }
  }

  static async getUsersSummary(_req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await AdminService.getUsersSummary();
      res.status(200).json({ success: true, data: summary });
    } catch (error) {
      next(error);
    }
  }

  static async getUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.getUsers(req.query as any);
      res.status(200).json({ success: true, data: result.users, meta: result.meta });
    } catch (error) {
      next(error);
    }
  }

  static async getUserById(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AdminService.getUserById(req.params.id);
      res.status(200).json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  static async createAdminUser(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AdminService.createAdminUser(req.user!.id, req.body);
      res.status(201).json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  static async updateUserProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AdminService.updateUserProfile(
        req.user!.id,
        req.params.id,
        req.body
      );
      res.status(200).json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  static async updateUserStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AdminService.updateUserStatus(
        req.user!.id,
        req.params.id,
        req.body.status,
        req.body.reason
      );
      res.status(200).json({
        success: true,
        data: user
      });
    } catch (error) {
      next(error);
    }
  }

  static async checkUserDependencies(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.checkUserDependencies(req.params.id);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async deleteOrDeactivateUser(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.deleteOrDeactivateUser(
        req.user!.id,
        req.params.id,
        req.body || {}
      );
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async updateUserRole(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await AdminService.updateUserRole(
        req.user!.id,
        req.params.id,
        req.body.role
      );
      res.status(200).json({
        success: true,
        data: user
      });
    } catch (error) {
      next(error);
    }
  }

  static async getAmbassadors(_req: Request, res: Response, next: NextFunction) {
    try {
      const ambassadors = await AdminService.getAmbassadors();
      res.status(200).json({
        success: true,
        data: ambassadors
      });
    } catch (error) {
      next(error);
    }
  }

  static async approveAmbassador(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.approveAmbassador(req.user!.id, req.params.id);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async revokeAmbassador(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.revokeAmbassador(req.user!.id, req.params.id);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async getOpportunitiesSummary(_req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await AdminService.getOpportunitiesSummary();
      res.status(200).json({ success: true, data: summary });
    } catch (error) {
      next(error);
    }
  }

  static async getPosts(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.getAllPosts(req.query as any);
      res.status(200).json({ success: true, data: result.posts, meta: result.meta });
    } catch (error) {
      next(error);
    }
  }

  static async getPostById(req: Request, res: Response, next: NextFunction) {
    try {
      const post = await AdminService.getPostById(req.params.id);
      res.status(200).json({ success: true, data: post });
    } catch (error) {
      next(error);
    }
  }

  static async createPost(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.createPost(req.user!.id, req.body);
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
      const post = await AdminService.updatePost(req.user!.id, req.params.id, req.body);
      res.status(200).json({
        success: true,
        data: post
      });
    } catch (error) {
      next(error);
    }
  }

  static async overridePostStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const post = await AdminService.overridePostStatus(
        req.user!.id,
        req.params.id,
        {
          status: req.body.status,
          reason: req.body.reason
        }
      );
      res.status(200).json({
        success: true,
        data: post
      });
    } catch (error) {
      next(error);
    }
  }

  static async deletePost(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.deletePost(req.user!.id, req.params.id);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async getAuditLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.getAuditLogs(req.query as any);
      res.status(200).json({ success: true, data: result.logs, meta: result.meta });
    } catch (error) {
      next(error);
    }
  }

  static async getReports(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.getReports(req.query as any);
      res.status(200).json({ success: true, data: result.reports, meta: result.meta });
    } catch (error) {
      next(error);
    }
  }

  static async getReportsSummary(_req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await AdminService.getReportsSummary();
      res.status(200).json({ success: true, data: summary });
    } catch (error) {
      next(error);
    }
  }

  static async getReportById(req: Request, res: Response, next: NextFunction) {
    try {
      const report = await AdminService.getReportById(req.params.id);
      res.status(200).json({ success: true, data: report });
    } catch (error) {
      next(error);
    }
  }

  static async updateReportStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.updateReportStatus(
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

  static async resolveReport(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AdminService.resolveReport(req.user!.id, req.params.id, req.body);
      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  // --- RBAC & Staff Management Endpoints ---

  static async getMyPermissions(req: Request, res: Response, next: NextFunction) {
    try {
      const effective = await RbacService.getEffectivePermissions(req.user!.id);
      res.status(200).json({
        success: true,
        data: {
          userId: effective.userId,
          isSuperAdmin: effective.isSuperAdmin,
          roles: effective.roles,
          permissions: Array.from(effective.permissions),
          directPermissions: effective.directPermissions
        }
      });
    } catch (error) {
      next(error);
    }
  }

  static async getPermissionCatalog(_req: Request, res: Response, next: NextFunction) {
    try {
      res.status(200).json({
        success: true,
        data: PERMISSION_CATALOG
      });
    } catch (error) {
      next(error);
    }
  }

  static async getRoles(_req: Request, res: Response, next: NextFunction) {
    try {
      const roles = await RbacService.getRoles();
      res.status(200).json({ success: true, data: roles });
    } catch (error) {
      next(error);
    }
  }

  static async getRoleById(req: Request, res: Response, next: NextFunction) {
    try {
      const role = await RbacService.getRoleById(req.params.id);
      res.status(200).json({ success: true, data: role });
    } catch (error) {
      next(error);
    }
  }

  static async createRole(req: Request, res: Response, next: NextFunction) {
    try {
      const role = await RbacService.createRole(req.user!.id, req.body);
      res.status(201).json({ success: true, data: role });
    } catch (error) {
      next(error);
    }
  }

  static async updateRole(req: Request, res: Response, next: NextFunction) {
    try {
      const role = await RbacService.updateRole(req.user!.id, req.params.id, req.body);
      res.status(200).json({ success: true, data: role });
    } catch (error) {
      next(error);
    }
  }

  static async deleteRole(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await RbacService.deleteRole(req.user!.id, req.params.id);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async getStaffInvitations(_req: Request, res: Response, next: NextFunction) {
    try {
      const invitations = await RbacService.getStaffInvitations();
      res.status(200).json({ success: true, data: invitations });
    } catch (error) {
      next(error);
    }
  }

  static async inviteStaff(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await RbacService.createStaffInvitation(req.user!.id, req.body);
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async revokeStaffInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await RbacService.revokeStaffInvitation(req.user!.id, req.params.id);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async assignStaffRoles(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await RbacService.assignRolesToUser(req.user!.id, req.params.userId, req.body);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async grantUserPermission(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await RbacService.grantDirectPermission(req.user!.id, req.params.userId, req.body);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async revokeUserPermission(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await RbacService.revokeDirectPermission(req.user!.id, req.params.userId, req.params.permissionId);
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async getStaffMembers(_req: Request, res: Response, next: NextFunction) {
    try {
      const staff = await RbacService.getStaffMembers();
      res.status(200).json({ success: true, data: staff });
    } catch (error) {
      next(error);
    }
  }

  static async getStaffMemberById(req: Request, res: Response, next: NextFunction) {
    try {
      const staff = await RbacService.getStaffMemberById(req.params.userId);
      res.status(200).json({ success: true, data: staff });
    } catch (error) {
      next(error);
    }
  }
}
