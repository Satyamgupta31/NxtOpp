import { Router } from 'express';
import { AdminController } from './admin.controller';
import { AnnouncementsController } from './announcements.controller';
import { authenticate } from '../../middleware/auth';
import { requirePermission, requireAnyPermission } from '../../middleware/rbac';
import { validateBody, validateQuery } from '../../middleware/validate';
import {
  AppPermission,
  resolveReportSchema,
  queryReportsSchema,
  updateReportStatusSchema,
  queryPostsSchema,
  queryAdminPostsSchema,
  createAdminPostSchema,
  updateAdminPostSchema,
  overridePostStatusSchema,
  createRoleSchema,
  updateRoleSchema,
  inviteStaffSchema,
  assignStaffRolesSchema,
  grantUserPermissionSchema,
  previewAnnouncementSchema,
  sendAnnouncementSchema,
  queryAnnouncementsSchema,
  queryAdminUsersSchema,
  createAdminUserSchema,
  adminUpdateUserProfileSchema,
  adminUpdateUserStatusSchema,
  deleteUserSchema
} from '@nxtopp/shared';

const router = Router();

// All admin endpoints require authentication
router.use(authenticate);

// Current user's effective permissions
router.get('/me/permissions', AdminController.getMyPermissions);

// RBAC Permissions Catalog
router.get(
  '/permissions',
  requirePermission(AppPermission.ROLES_PERMISSIONS_VIEW),
  AdminController.getPermissionCatalog
);

// Dashboard
router.get(
  '/dashboard-stats',
  requirePermission(AppPermission.DASHBOARD_VIEW),
  AdminController.getDashboardStats
);

// Users Management
router.get(
  '/users/summary',
  requirePermission(AppPermission.USERS_VIEW),
  AdminController.getUsersSummary
);
router.get(
  '/users',
  requirePermission(AppPermission.USERS_VIEW),
  validateQuery(queryAdminUsersSchema),
  AdminController.getUsers
);
router.post(
  '/users',
  requirePermission(AppPermission.USERS_EDIT),
  validateBody(createAdminUserSchema),
  AdminController.createAdminUser
);
router.get(
  '/users/:id',
  requirePermission(AppPermission.USERS_VIEW),
  AdminController.getUserById
);
router.patch(
  '/users/:id/profile',
  requirePermission(AppPermission.USERS_EDIT),
  validateBody(adminUpdateUserProfileSchema),
  AdminController.updateUserProfile
);
router.patch(
  '/users/:id/status',
  requirePermission(AppPermission.USERS_SUSPEND),
  validateBody(adminUpdateUserStatusSchema),
  AdminController.updateUserStatus
);
router.patch(
  '/users/:id/role',
  requirePermission(AppPermission.USERS_EDIT),
  AdminController.updateUserRole
);
router.get(
  '/users/:id/dependencies',
  requirePermission(AppPermission.USERS_DELETE),
  AdminController.checkUserDependencies
);
router.delete(
  '/users/:id',
  requirePermission(AppPermission.USERS_DELETE),
  validateBody(deleteUserSchema.optional()),
  AdminController.deleteOrDeactivateUser
);

// Ambassadors
router.get(
  '/ambassadors',
  requirePermission(AppPermission.AMBASSADORS_VIEW),
  AdminController.getAmbassadors
);
router.post(
  '/ambassadors/:id/approve',
  requirePermission(AppPermission.AMBASSADORS_APPROVE),
  AdminController.approveAmbassador
);
router.post(
  '/ambassadors/:id/revoke',
  requirePermission(AppPermission.AMBASSADORS_APPROVE),
  AdminController.revokeAmbassador
);

// Posts / Opportunities Moderation & Administration
router.get(
  '/posts/summary',
  requirePermission(AppPermission.OPPORTUNITIES_VIEW),
  AdminController.getOpportunitiesSummary
);
router.get(
  '/posts',
  validateQuery(queryAdminPostsSchema),
  requirePermission(AppPermission.OPPORTUNITIES_VIEW),
  AdminController.getPosts
);
router.get(
  '/posts/:id',
  requirePermission(AppPermission.OPPORTUNITIES_VIEW),
  AdminController.getPostById
);
router.post(
  '/posts',
  validateBody(createAdminPostSchema),
  requirePermission(AppPermission.OPPORTUNITIES_CREATE),
  AdminController.createPost
);
router.patch(
  '/posts/:id',
  validateBody(updateAdminPostSchema),
  requirePermission(AppPermission.OPPORTUNITIES_EDIT),
  AdminController.updatePost
);
router.patch(
  '/posts/:id/status',
  validateBody(overridePostStatusSchema),
  requireAnyPermission(
    AppPermission.OPPORTUNITIES_APPROVE,
    AppPermission.OPPORTUNITIES_REJECT,
    AppPermission.OPPORTUNITIES_SUSPEND,
    AppPermission.OPPORTUNITIES_EDIT
  ),
  AdminController.overridePostStatus
);
router.delete(
  '/posts/:id',
  requirePermission(AppPermission.OPPORTUNITIES_DELETE),
  AdminController.deletePost
);

// Audit Logs
router.get(
  '/audit-logs',
  requirePermission(AppPermission.AUDIT_LOGS_VIEW),
  AdminController.getAuditLogs
);

// Reports Management
router.get(
  '/reports/summary',
  requirePermission(AppPermission.REPORTS_VIEW),
  AdminController.getReportsSummary
);
router.get(
  '/reports',
  validateQuery(queryReportsSchema),
  requirePermission(AppPermission.REPORTS_VIEW),
  AdminController.getReports
);
router.get(
  '/reports/:id',
  requirePermission(AppPermission.REPORTS_VIEW),
  AdminController.getReportById
);
router.patch(
  '/reports/:id/status',
  validateBody(updateReportStatusSchema),
  requirePermission(AppPermission.REPORTS_REVIEW),
  AdminController.updateReportStatus
);
router.post(
  '/reports/:id/resolve',
  validateBody(resolveReportSchema),
  requirePermission(AppPermission.REPORTS_RESOLVE),
  AdminController.resolveReport
);

// Roles & Permissions Management
router.get(
  '/roles',
  requirePermission(AppPermission.ROLES_PERMISSIONS_VIEW),
  AdminController.getRoles
);
router.get(
  '/roles/:id',
  requirePermission(AppPermission.ROLES_PERMISSIONS_VIEW),
  AdminController.getRoleById
);
router.post(
  '/roles',
  validateBody(createRoleSchema),
  requirePermission(AppPermission.ROLES_PERMISSIONS_CREATE),
  AdminController.createRole
);
router.patch(
  '/roles/:id',
  validateBody(updateRoleSchema),
  requirePermission(AppPermission.ROLES_PERMISSIONS_EDIT),
  AdminController.updateRole
);
router.delete(
  '/roles/:id',
  requirePermission(AppPermission.ROLES_PERMISSIONS_DELETE),
  AdminController.deleteRole
);

// Staff Management & Invitations
router.get(
  '/staff',
  requirePermission(AppPermission.STAFF_MANAGEMENT_VIEW),
  AdminController.getStaffMembers
);
router.get(
  '/staff/invitations',
  requirePermission(AppPermission.STAFF_MANAGEMENT_VIEW),
  AdminController.getStaffInvitations
);
router.get(
  '/staff/:userId',
  requirePermission(AppPermission.STAFF_MANAGEMENT_VIEW),
  AdminController.getStaffMemberById
);
router.post(
  '/staff/invite',
  validateBody(inviteStaffSchema),
  requirePermission(AppPermission.STAFF_MANAGEMENT_INVITE),
  AdminController.inviteStaff
);
router.post(
  '/staff/invitations/:id/revoke',
  requirePermission(AppPermission.STAFF_MANAGEMENT_INVITE),
  AdminController.revokeStaffInvitation
);
router.post(
  '/staff/:userId/roles',
  validateBody(assignStaffRolesSchema),
  requirePermission(AppPermission.STAFF_MANAGEMENT_ASSIGN_ROLES),
  AdminController.assignStaffRoles
);
router.post(
  '/staff/:userId/permissions',
  validateBody(grantUserPermissionSchema),
  requirePermission(AppPermission.STAFF_MANAGEMENT_MANAGE_PERMISSIONS),
  AdminController.grantUserPermission
);
router.delete(
  '/staff/:userId/permissions/:permissionId',
  requirePermission(AppPermission.STAFF_MANAGEMENT_MANAGE_PERMISSIONS),
  AdminController.revokeUserPermission
);

// Announcements & Communication (Email-first & In-App)
router.get(
  '/announcements/config',
  requirePermission(AppPermission.USERS_VIEW),
  AnnouncementsController.getEmailConfigStatus
);
router.get(
  '/announcements',
  validateQuery(queryAnnouncementsSchema),
  requirePermission(AppPermission.USERS_VIEW),
  AnnouncementsController.getHistory
);
router.get(
  '/announcements/:id',
  requirePermission(AppPermission.USERS_VIEW),
  AnnouncementsController.getDetails
);
router.post(
  '/announcements/preview',
  validateBody(previewAnnouncementSchema),
  requirePermission(AppPermission.USERS_EDIT),
  AnnouncementsController.previewAnnouncement
);
router.post(
  '/announcements/send',
  validateBody(sendAnnouncementSchema),
  requirePermission(AppPermission.USERS_EDIT),
  AnnouncementsController.sendAnnouncement
);

export const adminRoutes = router;
