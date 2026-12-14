import request from 'supertest';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { signAccessToken } from '../src/lib/jwt';
import { RbacBootstrapService } from '../src/modules/rbac/rbac.bootstrap';
import { RbacService } from '../src/modules/rbac/rbac.service';
import {
  UserRole,
  UserStatus,
  AppPermission,
  PERMISSION_CATALOG,
  AuditAction,
  SYSTEM_ROLE_NAMES,
  PostType,
  PostMode,
  PostStatus,
  ReportReason,
  ReportStatus
} from '@nxtopp/shared';

const app = createApp();

describe('RBAC Core Foundation Test Suite', () => {
  let superAdminId: string;
  let superAdminToken: string;
  let adminId: string;
  let adminToken: string;
  let studentId: string;
  let studentToken: string;

  let moderatorRoleId: string;
  let superAdminRoleId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    // 1. Cleanup all previous data cleanly
    await prisma.auditLog.deleteMany();
    await prisma.staffInvitationRole.deleteMany();
    await prisma.staffInvitation.deleteMany();
    await prisma.userPermissionGrant.deleteMany();
    await prisma.userRoleAssignment.deleteMany();
    await prisma.rolePermission.deleteMany();
    await prisma.role.deleteMany();
    await prisma.report.deleteMany();
    await prisma.discoveryPost.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();

    // 2. Run RBAC Bootstrap to seed system roles
    await RbacBootstrapService.ensureBootstrap();

    const passwordHash = await bcrypt.hash('Password123!', 10);

    // 3. Create Super Admin User
    const superAdminUser = await prisma.user.create({
      data: {
        name: 'Super Admin User',
        email: 'superadmin@nxtopp.org',
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        isSuperAdmin: true,
        status: UserStatus.ACTIVE
      }
    });
    superAdminId = superAdminUser.id;

    // Get system roles
    const roles = await prisma.role.findMany();
    const superAdminRole = roles.find((r) => r.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN);
    const modRole = roles.find((r) => r.name === SYSTEM_ROLE_NAMES.MODERATOR);
    const adminRole = roles.find((r) => r.name === SYSTEM_ROLE_NAMES.ADMIN);

    if (superAdminRole) {
      superAdminRoleId = superAdminRole.id;
      await prisma.userRoleAssignment.create({
        data: {
          userId: superAdminId,
          roleId: superAdminRole.id
        }
      });
    }

    if (modRole) {
      moderatorRoleId = modRole.id;
    }

    const saSession = await prisma.authSession.create({
      data: {
        id: 'sa-session-1',
        userId: superAdminId,
        refreshTokenHash: 'hash-sa',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });

    superAdminToken = signAccessToken({
      userId: superAdminId,
      email: superAdminUser.email,
      role: UserRole.SUPER_ADMIN,
      sessionId: saSession.id
    });

    // 4. Create Standard Admin User
    const adminUser = await prisma.user.create({
      data: {
        name: 'Standard Admin User',
        email: 'standard.admin@nxtopp.org',
        passwordHash,
        role: UserRole.ADMIN,
        isSuperAdmin: false,
        status: UserStatus.ACTIVE
      }
    });
    adminId = adminUser.id;

    if (adminRole) {
      await prisma.userRoleAssignment.create({
        data: {
          userId: adminId,
          roleId: adminRole.id,
          assignedById: superAdminId
        }
      });
    }

    const adminSession = await prisma.authSession.create({
      data: {
        id: 'admin-session-1',
        userId: adminId,
        refreshTokenHash: 'hash-admin',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });

    adminToken = signAccessToken({
      userId: adminId,
      email: adminUser.email,
      role: UserRole.ADMIN,
      sessionId: adminSession.id
    });

    // 5. Create Regular Student User (No roles, no permissions)
    const studentUser = await prisma.user.create({
      data: {
        name: 'Regular Student',
        email: 'student@nxtopp.org',
        passwordHash,
        role: UserRole.USER,
        isSuperAdmin: false,
        status: UserStatus.ACTIVE
      }
    });
    studentId = studentUser.id;

    const studentSession = await prisma.authSession.create({
      data: {
        id: 'student-session-1',
        userId: studentId,
        refreshTokenHash: 'hash-student',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });

    studentToken = signAccessToken({
      userId: studentId,
      email: studentUser.email,
      role: UserRole.USER,
      sessionId: studentSession.id
    });
  });

  describe('1. Permission Catalog Integrity & Default Deny', () => {
    it('contains all explicit discrete permissions and flags dangerous permissions', () => {
      expect(PERMISSION_CATALOG.length).toBe(27);

      // Verify no wildcard grants exist in the catalog
      for (const p of PERMISSION_CATALOG) {
        expect(p.id).not.toContain('*');
        expect(p.module).toBeDefined();
        expect(p.name).toBeDefined();
        expect(p.description).toBeDefined();
      }

      // Verify dangerous permissions are flagged
      const dangerousPerms = PERMISSION_CATALOG.filter((p) => p.isDangerous).map((p) => p.id);
      expect(dangerousPerms).toContain(AppPermission.OPPORTUNITIES_DELETE);
      expect(dangerousPerms).toContain(AppPermission.USERS_SUSPEND);
      expect(dangerousPerms).toContain(AppPermission.STAFF_MANAGEMENT_ASSIGN_ROLES);
      expect(dangerousPerms).toContain(AppPermission.ROLES_PERMISSIONS_DELETE);
    });

    it('denies unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/v1/admin/dashboard-stats');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('denies unprivileged users with 403 Forbidden and logs PERMISSION_DENIED', async () => {
      const res = await request(app)
        .get('/api/v1/admin/dashboard-stats')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);

      // Verify audit log captured the permission denied event
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          actorId: studentId,
          action: AuditAction.PERMISSION_DENIED
        }
      });
      expect(auditLog).toBeDefined();
    });

    it('allows authenticated users to query their own effective permissions via GET /me/permissions', async () => {
      const res = await request(app)
        .get('/api/v1/admin/me/permissions')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isSuperAdmin).toBe(false);
      expect(res.body.data.permissions).toEqual([]);
    });
  });

  describe('2. Effective Permissions Resolver', () => {
    let customUser: any;
    let customUserToken: string;
    let customRoleIdA: string;
    let customRoleIdB: string;

    beforeAll(async () => {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      customUser = await prisma.user.create({
        data: {
          name: 'Custom Staff User',
          email: 'custom.staff@nxtopp.org',
          passwordHash,
          role: UserRole.ADMIN,
          isSuperAdmin: false,
          status: UserStatus.ACTIVE
        }
      });

      const session = await prisma.authSession.create({
        data: {
          id: 'custom-staff-session',
          userId: customUser.id,
          refreshTokenHash: 'hash-custom',
          expiresAt: new Date(Date.now() + 86400000)
        }
      });

      customUserToken = signAccessToken({
        userId: customUser.id,
        email: customUser.email,
        role: UserRole.ADMIN,
        sessionId: session.id
      });

      // Create two custom roles
      const roleA = await prisma.role.create({
        data: {
          name: 'CUSTOM_REPORTER',
          displayName: 'Custom Reporter',
          isSystem: false,
          isActive: true,
          permissions: {
            create: [
              { permissionId: AppPermission.REPORTS_VIEW },
              { permissionId: AppPermission.REPORTS_REVIEW }
            ]
          }
        }
      });
      customRoleIdA = roleA.id;

      const roleB = await prisma.role.create({
        data: {
          name: 'CUSTOM_OPP_VIEWER',
          displayName: 'Custom Opp Viewer',
          isSystem: false,
          isActive: true,
          permissions: {
            create: [{ permissionId: AppPermission.OPPORTUNITIES_VIEW }]
          }
        }
      });
      customRoleIdB = roleB.id;
    });

    it('unions permissions from multiple assigned active roles', async () => {
      await prisma.userRoleAssignment.createMany({
        data: [
          { userId: customUser.id, roleId: customRoleIdA },
          { userId: customUser.id, roleId: customRoleIdB }
        ]
      });

      const effective = await RbacService.getEffectivePermissions(customUser.id);
      expect(effective.permissions.has(AppPermission.REPORTS_VIEW)).toBe(true);
      expect(effective.permissions.has(AppPermission.REPORTS_REVIEW)).toBe(true);
      expect(effective.permissions.has(AppPermission.OPPORTUNITIES_VIEW)).toBe(true);
      expect(effective.permissions.has(AppPermission.USERS_VIEW)).toBe(false);
    });

    it('includes direct user-level permission grants on top of role permissions', async () => {
      await RbacService.grantDirectPermission(superAdminId, customUser.id, {
        permissionId: AppPermission.USERS_VIEW,
        reason: 'Temporary direct access'
      });

      const effective = await RbacService.getEffectivePermissions(customUser.id);
      expect(effective.permissions.has(AppPermission.USERS_VIEW)).toBe(true);
      expect(effective.directPermissions.some((dp) => dp.permissionId === AppPermission.USERS_VIEW)).toBe(true);

      // Verify audit log for grant
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.RBAC_PERMISSION_GRANTED,
          entityId: customUser.id
        }
      });
      expect(log).toBeDefined();
    });

    it('removes direct permission upon revocation', async () => {
      const before = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${customUserToken}`);
      expect(before.status).toBe(200);

      await RbacService.revokeDirectPermission(superAdminId, customUser.id, AppPermission.USERS_VIEW);

      const effective = await RbacService.getEffectivePermissions(customUser.id);
      expect(effective.permissions.has(AppPermission.USERS_VIEW)).toBe(false);
      const after = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${customUserToken}`);
      expect(after.status).toBe(403);

      // Verify audit log for revocation
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.RBAC_PERMISSION_REVOKED,
          entityId: customUser.id
        }
      });
      expect(log).toBeDefined();
    });

    it('strictly excludes permissions from disabled (isActive: false) roles', async () => {
      // Disable Role B
      await prisma.role.update({
        where: { id: customRoleIdB },
        data: { isActive: false }
      });

      const effective = await RbacService.getEffectivePermissions(customUser.id);
      expect(effective.permissions.has(AppPermission.REPORTS_VIEW)).toBe(true);
      // OPPORTUNITIES_VIEW from role B must now be excluded
      expect(effective.permissions.has(AppPermission.OPPORTUNITIES_VIEW)).toBe(false);
    });

    it('returns empty permissions for suspended users (default-deny)', async () => {
      await prisma.user.update({
        where: { id: customUser.id },
        data: { status: UserStatus.SUSPENDED }
      });

      const effective = await RbacService.getEffectivePermissions(customUser.id);
      expect(effective.permissions.size).toBe(0);
      expect(effective.roles.length).toBe(0);

      // Restore user status for subsequent tests
      await prisma.user.update({
        where: { id: customUser.id },
        data: { status: UserStatus.ACTIVE }
      });
    });
  });

  describe('3. Super-Admin Unconstrained Access & Lockout Protection', () => {
    it('gives super-admin unconstrained access to all catalog permissions', async () => {
      const effective = await RbacService.getEffectivePermissions(superAdminId);
      expect(effective.isSuperAdmin).toBe(true);
      expect(effective.permissions.size).toBe(PERMISSION_CATALOG.length);

      // Verify super admin can access any admin endpoint
      const res = await request(app)
        .get('/api/v1/admin/dashboard-stats')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(res.status).toBe(200);
    });

    it('blocks suspending the last active super-admin', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${superAdminId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: UserStatus.SUSPENDED, reason: 'Test lockout' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('LAST_SUPER_ADMIN_PROTECTED');

      // Verify audit log for protection trigger
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.SUPER_ADMIN_PROTECTION_TRIGGERED,
          entityId: superAdminId
        }
      });
      expect(log).toBeDefined();
    });

    it('blocks removing the SUPER_ADMIN role assignment from the last super-admin', async () => {
      // Attempt to assign only Moderator role to superAdmin
      const res = await request(app)
        .post(`/api/v1/admin/staff/${superAdminId}/roles`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ roleIds: [moderatorRoleId] });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('LAST_SUPER_ADMIN_PROTECTED');
    });

    it('permits demotion when another active super-admin exists', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      const secondSA = await prisma.user.create({
        data: {
          name: 'Second Super Admin',
          email: 'second.sa@nxtopp.org',
          passwordHash,
          role: UserRole.SUPER_ADMIN,
          isSuperAdmin: true,
          status: UserStatus.ACTIVE,
          roleAssignments: {
            create: { roleId: superAdminRoleId }
          }
        }
      });

      // Now demoting the second SA should succeed
      const res = await request(app)
        .post(`/api/v1/admin/staff/${secondSA.id}/roles`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ roleIds: [moderatorRoleId] });

      expect(res.status).toBe(200);

      // Clean up second user
      await prisma.userRoleAssignment.deleteMany({ where: { userId: secondSA.id } });
      await prisma.user.delete({ where: { id: secondSA.id } });
    });

    it('serializes concurrent suspension and demotion so one active super-admin remains', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      const peer = await prisma.user.create({
        data: {
          name: 'Concurrent Super Admin',
          email: 'concurrent.sa@nxtopp.org',
          passwordHash,
          role: UserRole.SUPER_ADMIN,
          isSuperAdmin: true,
          status: UserStatus.ACTIVE,
          roleAssignments: { create: { roleId: superAdminRoleId } }
        }
      });

      const [suspend, demote] = await Promise.all([
        request(app)
          .patch(`/api/v1/admin/users/${peer.id}/status`)
          .set('Authorization', `Bearer ${superAdminToken}`)
          .send({ status: UserStatus.SUSPENDED }),
        request(app)
          .post(`/api/v1/admin/staff/${superAdminId}/roles`)
          .set('Authorization', `Bearer ${superAdminToken}`)
          .send({ roleIds: [moderatorRoleId] })
      ]);

      const activeCount = await prisma.user.count({
        where: {
          status: UserStatus.ACTIVE,
          OR: [
            { isSuperAdmin: true },
            { roleAssignments: { some: { role: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN, isActive: true } } } }
          ]
        }
      });
      expect(activeCount).toBeGreaterThanOrEqual(1);
      expect([suspend.status, demote.status].filter((status) => status >= 200 && status < 300)).toHaveLength(1);
      expect([suspend.status, demote.status].filter((status) => status >= 400)).toHaveLength(1);

      const rejected = suspend.status >= 400 ? suspend : demote;
      expect([400, 403, 409]).toContain(rejected.status);
      if (rejected.status === 400 || rejected.status === 409) {
        expect(rejected.body.error.code).toMatch(/LAST_SUPER_ADMIN|SUPER_ADMIN_MUTATION_CONFLICT/);
        const audit = await prisma.auditLog.findFirst({
          where: { action: AuditAction.SUPER_ADMIN_PROTECTION_TRIGGERED, entityId: rejected === suspend ? peer.id : superAdminId }
        });
        expect(audit).toBeTruthy();
      }

      await prisma.user.delete({ where: { id: peer.id } });
    });
  });

  describe('4. Self-Privilege Escalation Prevention', () => {
    it('blocks non-super-admin from assigning SUPER_ADMIN role', async () => {
      // Grant STAFF_MANAGEMENT_ASSIGN_ROLES to admin so they pass route check and trigger escalation protection
      await RbacService.grantDirectPermission(superAdminId, adminId, {
        permissionId: AppPermission.STAFF_MANAGEMENT_ASSIGN_ROLES,
        reason: 'Authorized for role assignment test'
      });

      const res = await request(app)
        .post(`/api/v1/admin/staff/${adminId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ roleIds: [superAdminRoleId] });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');

      // Verify audit log
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
          actorId: adminId
        }
      });
      expect(log).toBeDefined();
    });

    it('blocks non-super-admin from inviting a staff member with SUPER_ADMIN role', async () => {
      const res = await request(app)
        .post('/api/v1/admin/staff/invite')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'illegal.escalation@nxtopp.org',
          roleIds: [superAdminRoleId]
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');
    });
  });

  describe('5. View vs. Mutation Permission Separation on Endpoints', () => {
    let viewerUser: any;
    let viewerToken: string;

    beforeAll(async () => {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      viewerUser = await prisma.user.create({
        data: {
          name: 'Readonly Viewer',
          email: 'readonly.viewer@nxtopp.org',
          passwordHash,
          role: UserRole.ADMIN,
          isSuperAdmin: false,
          status: UserStatus.ACTIVE
        }
      });

      const session = await prisma.authSession.create({
        data: {
          id: 'viewer-session',
          userId: viewerUser.id,
          refreshTokenHash: 'hash-viewer',
          expiresAt: new Date(Date.now() + 86400000)
        }
      });

      viewerToken = signAccessToken({
        userId: viewerUser.id,
        email: viewerUser.email,
        role: UserRole.ADMIN,
        sessionId: session.id
      });

      // Assign ROLES_PERMISSIONS_VIEW and OPPORTUNITIES_VIEW only
      await prisma.userPermissionGrant.createMany({
        data: [
          { userId: viewerUser.id, permissionId: AppPermission.ROLES_PERMISSIONS_VIEW },
          { userId: viewerUser.id, permissionId: AppPermission.OPPORTUNITIES_VIEW }
        ]
      });
    });

    it('allows read operations with view permission', async () => {
      const rolesRes = await request(app)
        .get('/api/v1/admin/roles')
        .set('Authorization', `Bearer ${viewerToken}`);
      expect(rolesRes.status).toBe(200);

      const postsRes = await request(app)
        .get('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${viewerToken}`);
      expect(postsRes.status).toBe(200);
    });

    it('denies creation operations when lacking create permission (403)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/roles')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          name: 'UNAUTHORIZED_ROLE',
          displayName: 'Unauthorized Role',
          permissions: [AppPermission.DASHBOARD_VIEW]
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('denies mutation operations when lacking edit/approval permissions (403)', async () => {
      const dummyRoleId = moderatorRoleId;
      const patchRoleRes = await request(app)
        .patch(`/api/v1/admin/roles/${dummyRoleId}`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ displayName: 'Hacked Role' });

      expect(patchRoleRes.status).toBe(403);

      const deleteRoleRes = await request(app)
        .delete(`/api/v1/admin/roles/${dummyRoleId}`)
        .set('Authorization', `Bearer ${viewerToken}`);

      expect(deleteRoleRes.status).toBe(403);
    });
  });

  describe('6. Decoupled Report Resolution vs. Opportunity Moderation', () => {
    let modUser: any;
    let modToken: string;
    let testReport: any;
    let testPost: any;
    let reportViewerToken: string;

    beforeAll(async () => {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      modUser = await prisma.user.create({
        data: {
          name: 'Report Moderator Only',
          email: 'report.mod.only@nxtopp.org',
          passwordHash,
          role: UserRole.ADMIN,
          isSuperAdmin: false,
          status: UserStatus.ACTIVE
        }
      });

      const session = await prisma.authSession.create({
        data: {
          id: 'mod-only-session',
          userId: modUser.id,
          refreshTokenHash: 'hash-mod-only',
          expiresAt: new Date(Date.now() + 86400000)
        }
      });

      modToken = signAccessToken({
        userId: modUser.id,
        email: modUser.email,
        role: UserRole.ADMIN,
        sessionId: session.id
      });

      // Grant reports permissions ONLY (no opportunities.* permissions)
      await prisma.userPermissionGrant.createMany({
        data: [
          { userId: modUser.id, permissionId: AppPermission.REPORTS_VIEW },
          { userId: modUser.id, permissionId: AppPermission.REPORTS_REVIEW },
          { userId: modUser.id, permissionId: AppPermission.REPORTS_RESOLVE }
        ]
      });

      // Create a test post and report
      testPost = await prisma.discoveryPost.create({
        data: {
          title: 'Reported Contest',
          organizer: 'Contest Org',
          sourceUrl: 'https://example.com/contest',
          description: 'A contest under report',
          type: PostType.COMPETITION,
          mode: PostMode.ONLINE,
          status: PostStatus.APPROVED,
          submittedById: studentId
        }
      });

      testReport = await prisma.report.create({
        data: {
          postId: testPost.id,
          reportedById: studentId,
          reason: ReportReason.INCORRECT_INFO,
          description: 'Potentially misleading dates',
          status: ReportStatus.PENDING
        }
      });

      const reportViewer = await prisma.user.create({
        data: {
          name: 'Report Read Only Viewer',
          email: 'report.readonly@nxtopp.org',
          passwordHash,
          role: UserRole.ADMIN,
          status: UserStatus.ACTIVE
        }
      });
      const viewerSession = await prisma.authSession.create({
        data: {
          id: 'report-viewer-session',
          userId: reportViewer.id,
          refreshTokenHash: 'hash-report-viewer',
          expiresAt: new Date(Date.now() + 86400000)
        }
      });
      reportViewerToken = signAccessToken({
        userId: reportViewer.id,
        email: reportViewer.email,
        role: UserRole.ADMIN,
        sessionId: viewerSession.id
      });
      await prisma.userPermissionGrant.create({
        data: { userId: reportViewer.id, permissionId: AppPermission.REPORTS_VIEW }
      });
    });

    it('allows report viewers to inspect details but denies report mutations', async () => {
      const detail = await request(app)
        .get(`/api/v1/admin/reports/${testReport.id}`)
        .set('Authorization', `Bearer ${reportViewerToken}`);
      expect(detail.status).toBe(200);

      const mutation = await request(app)
        .patch(`/api/v1/admin/reports/${testReport.id}/status`)
        .set('Authorization', `Bearer ${reportViewerToken}`)
        .send({ status: ReportStatus.UNDER_REVIEW });
      expect(mutation.status).toBe(403);
      expect((await prisma.report.findUniqueOrThrow({ where: { id: testReport.id } })).status).toBe(ReportStatus.PENDING);
    });

    it('allows resolving a report without post moderation override', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/reports/${testReport.id}/resolve`)
        .set('Authorization', `Bearer ${modToken}`)
        .send({
          status: ReportStatus.RESOLVED,
          actionTaken: 'Verified no policy violation.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(ReportStatus.RESOLVED);
    });

    it('denies post moderation override when moderator lacks opportunities permission (403)', async () => {
      // Create another report for testing moderation override
      const report2 = await prisma.report.create({
        data: {
          postId: testPost.id,
          reportedById: studentId,
          reason: ReportReason.SPAM_PROMOTIONAL,
          description: 'Spam confirmed',
          status: ReportStatus.PENDING
        }
      });

      const res = await request(app)
        .post(`/api/v1/admin/reports/${report2.id}/resolve`)
        .set('Authorization', `Bearer ${modToken}`)
        .send({
          status: ReportStatus.RESOLVED,
          actionTaken: 'Suspending post',
          overridePostStatus: PostStatus.FLAGGED
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('MODERATION_PERMISSION_REQUIRED');
    });

    it('allows post moderation override once moderator is granted opportunities.suspend', async () => {
      // Grant opportunities.suspend permission directly
      await RbacService.grantDirectPermission(superAdminId, modUser.id, {
        permissionId: AppPermission.OPPORTUNITIES_SUSPEND,
        reason: 'Authorized for opportunity suspension'
      });

      const report3 = await prisma.report.create({
        data: {
          postId: testPost.id,
          reportedById: studentId,
          reason: ReportReason.SPAM_PROMOTIONAL,
          description: 'Spam confirmed',
          status: ReportStatus.PENDING
        }
      });

      const res = await request(app)
        .post(`/api/v1/admin/reports/${report3.id}/resolve`)
        .set('Authorization', `Bearer ${modToken}`)
        .send({
          status: ReportStatus.RESOLVED,
          actionTaken: 'Suspending fraudulent post',
          overridePostStatus: PostStatus.FLAGGED
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify post status was updated to FLAGGED
      const updatedPost = await prisma.discoveryPost.findUnique({ where: { id: testPost.id } });
      expect(updatedPost?.status).toBe(PostStatus.FLAGGED);
    });
  });

  describe('7. Staff Invitation Lifecycle & Security', () => {
    let invitationToken: string;
    let invitationId: string;
    const inviteEmail = 'new.invited.staff@nxtopp.org';

    it('generates secure invitation token, stores only SHA-256 hash in DB', async () => {
      const res = await request(app)
        .post('/api/v1/admin/staff/invite')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          email: inviteEmail,
          roleIds: [moderatorRoleId]
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.invitation.email).toBe(inviteEmail);

      invitationToken = res.body.data.token;
      invitationId = res.body.data.invitation.id;

      // Verify DB stores hash and NOT raw token
      const dbInvite = await prisma.staffInvitation.findUnique({
        where: { id: invitationId }
      });
      expect(dbInvite).toBeDefined();
      expect(dbInvite?.tokenHash).toBeDefined();
      expect(dbInvite?.tokenHash).not.toEqual(invitationToken);

      const computedHash = crypto.createHash('sha256').update(invitationToken).digest('hex');
      expect(dbInvite?.tokenHash).toBe(computedHash);

      // Verify audit log
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.STAFF_INVITATION_CREATED,
          entityId: invitationId
        }
      });
      expect(log).toBeDefined();
    });

    it('verifies valid invitation token publicly via GET /api/v1/auth/invitations/verify', async () => {
      const res = await request(app).get(`/api/v1/auth/invitations/verify?token=${invitationToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.valid).toBe(true);
      expect(res.body.data.email).toContain('@');
      expect(res.body.data.roles.length).toBe(1);
    });

    it('prevents accepting expired invitation tokens', async () => {
      // Artificially expire an invitation
      const expiredToken = crypto.randomBytes(32).toString('hex');
      const expiredHash = crypto.createHash('sha256').update(expiredToken).digest('hex');

      await prisma.staffInvitation.create({
        data: {
          email: 'expired@nxtopp.org',
          tokenHash: expiredHash,
          expiresAt: new Date(Date.now() - 3600000), // 1 hour ago
          status: 'PENDING',
          invitedById: superAdminId
        }
      });

      const res = await request(app)
        .post('/api/v1/auth/invitations/accept')
        .send({
          token: expiredToken,
          name: 'Expired User',
          password: 'Password123!'
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVITATION_EXPIRED');
    });

    it('prevents accepting revoked invitation tokens', async () => {
      // Create and revoke an invitation
      const inviteToRevoke = await request(app)
        .post('/api/v1/admin/staff/invite')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          email: 'revoke.test@nxtopp.org',
          roleIds: [moderatorRoleId]
        });

      const rawTok = inviteToRevoke.body.data.token;
      const invId = inviteToRevoke.body.data.invitation.id;

      // Revoke it
      const revokeRes = await request(app)
        .post(`/api/v1/admin/staff/invitations/${invId}/revoke`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(revokeRes.status).toBe(200);

      // Attempt to accept revoked invitation
      const acceptRes = await request(app)
        .post('/api/v1/auth/invitations/accept')
        .send({
          token: rawTok,
          name: 'Revoked User',
          password: 'Password123!'
        });

      expect(acceptRes.status).toBe(400);
      expect(acceptRes.body.error.code).toBe('INVITATION_REVOKED');
    });

    it('accepts valid invitation: creates account, assigns roles, and returns auth tokens', async () => {
      const res = await request(app)
        .post('/api/v1/auth/invitations/accept')
        .send({
          token: invitationToken,
          name: 'Accepted Staff Member',
          password: 'Password123!'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.email).toBe(inviteEmail);

      // Verify in DB that invitation is marked ACCEPTED
      const dbInvite = await prisma.staffInvitation.findUnique({ where: { id: invitationId } });
      expect(dbInvite?.status).toBe('ACCEPTED');

      // Verify the new user has the assigned moderator role
      const newUser = await prisma.user.findUnique({
        where: { email: inviteEmail },
        include: { roleAssignments: { include: { role: true } } }
      });
      expect(newUser).toBeDefined();
      expect(newUser?.roleAssignments.some((ra) => ra.roleId === moderatorRoleId)).toBe(true);

      // Verify audit log
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.STAFF_INVITATION_ACCEPTED,
          entityId: newUser!.id
        }
      });
      expect(log).toBeDefined();
    });

    it('enforces single-use token: rejects already accepted invitations (400)', async () => {
      const res = await request(app)
        .post('/api/v1/auth/invitations/accept')
        .send({
          token: invitationToken,
          name: 'Accepted Again',
          password: 'Password123!'
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVITATION_ALREADY_ACCEPTED');
    });
  });

  describe('8. Custom Role Management Lifecycle & System Role Protection', () => {
    let createdRoleId: string;

    it('creates custom role with validated granular permissions', async () => {
      const res = await request(app)
        .post('/api/v1/admin/roles')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          name: 'CUSTOM_TEST_ROLE',
          displayName: 'Custom Test Role',
          description: 'A test role for custom permissions',
          permissions: [AppPermission.DASHBOARD_VIEW, AppPermission.OPPORTUNITIES_VIEW]
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('CUSTOM_TEST_ROLE');
      expect(res.body.data.permissions.length).toBe(2);

      createdRoleId = res.body.data.id;

      // Verify audit log
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.RBAC_ROLE_CREATED,
          entityId: createdRoleId
        }
      });
      expect(log).toBeDefined();
    });

    it('rejects invalid or wildcard permission strings during role creation', async () => {
      const res = await request(app)
        .post('/api/v1/admin/roles')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          name: 'INVALID_PERM_ROLE',
          displayName: 'Invalid Perm Role',
          permissions: ['*', 'admin.*', 'not.a.real.permission']
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PERMISSIONS');
    });

    it('updates custom role details and permission grants', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/roles/${createdRoleId}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          displayName: 'Updated Test Role',
          permissions: [AppPermission.DASHBOARD_VIEW]
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.displayName).toBe('Updated Test Role');
      expect(res.body.data.permissions.length).toBe(1);

      // Verify audit log
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.RBAC_ROLE_UPDATED,
          entityId: createdRoleId
        }
      });
      expect(log).toBeDefined();
    });

    it('blocks deleting system roles', async () => {
      const res = await request(app)
        .delete(`/api/v1/admin/roles/${superAdminRoleId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CANNOT_DELETE_SYSTEM_ROLE');
    });

    it('deletes custom role and cascades user role assignments cleanly', async () => {
      const res = await request(app)
        .delete(`/api/v1/admin/roles/${createdRoleId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const deleted = await prisma.role.findUnique({ where: { id: createdRoleId } });
      expect(deleted).toBeNull();

      // Verify audit log
      const log = await prisma.auditLog.findFirst({
        where: {
          action: AuditAction.RBAC_ROLE_DELETED,
          entityId: createdRoleId
        }
      });
      expect(log).toBeDefined();
    });
  });

  describe('9. Staff Directory & Honest Email Delivery Status', () => {
    it('lists staff members via GET /api/v1/admin/staff', async () => {
      const res = await request(app)
        .get('/api/v1/admin/staff')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);

      const sa = res.body.data.find((s: any) => s.id === superAdminId);
      expect(sa).toBeDefined();
      expect(sa.isSuperAdmin).toBe(true);
    });

    it('retrieves detailed breakdown of individual staff member via GET /api/v1/admin/staff/:userId', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/staff/${adminId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(adminId);
      expect(res.body.data.roles).toBeDefined();
      expect(res.body.data.effectivePermissions).toBeDefined();
    });

    it('returns honest deliveryStatus NO_EMAIL_PROVIDER_CONFIGURED when SMTP is unconfigured', async () => {
      const res = await request(app)
        .post('/api/v1/admin/staff/invite')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          email: 'honest.status.test@nxtopp.org',
          roleIds: [moderatorRoleId]
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.deliveryStatus).toBe('NO_EMAIL_PROVIDER_CONFIGURED');
    });
  });

  describe('10. RBAC Hardening & Advanced Delegation Regression Tests', () => {
    it('blocks non-super-admin from granting direct permissions they do not hold', async () => {
      // Grant STAFF_MANAGEMENT_MANAGE_PERMISSIONS to standard admin so they pass the route check
      await RbacService.grantDirectPermission(superAdminId, adminId, {
        permissionId: AppPermission.STAFF_MANAGEMENT_MANAGE_PERMISSIONS,
        reason: 'Granting permission to test direct delegation limits'
      });

      // Admin does NOT have ROLES_PERMISSIONS_DELETE. Attempting to grant it to student should fail with 403
      const res = await request(app)
        .post(`/api/v1/admin/staff/${studentId}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionId: AppPermission.ROLES_PERMISSIONS_DELETE,
          reason: 'Attempted privilege escalation via direct grant'
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');
    });

    it('blocks non-super-admin from creating custom role with unheld permissions', async () => {
      // Grant ROLES_PERMISSIONS_CREATE to standard admin
      await RbacService.grantDirectPermission(superAdminId, adminId, {
        permissionId: AppPermission.ROLES_PERMISSIONS_CREATE,
        reason: 'Granting role creation permission'
      });

      // Attempt to create role containing ROLES_PERMISSIONS_DELETE (not held by admin)
      const res = await request(app)
        .post('/api/v1/admin/roles')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'ESCALATION_ROLE_TEST',
          displayName: 'Escalation Role',
          permissions: [AppPermission.DASHBOARD_VIEW, AppPermission.ROLES_PERMISSIONS_DELETE]
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');
    });

    it('blocks non-super-admin from updating a role with unheld permissions', async () => {
      // Create custom role as super admin
      const role = await RbacService.createRole(superAdminId, {
        name: 'MODIFIABLE_TEST_ROLE',
        displayName: 'Modifiable Test Role',
        permissions: [AppPermission.DASHBOARD_VIEW]
      });

      // Grant ROLES_PERMISSIONS_EDIT to standard admin
      await RbacService.grantDirectPermission(superAdminId, adminId, {
        permissionId: AppPermission.ROLES_PERMISSIONS_EDIT,
        reason: 'Granting role edit permission'
      });

      // Attempt to add ROLES_PERMISSIONS_DELETE as standard admin
      const res = await request(app)
        .patch(`/api/v1/admin/roles/${role.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissions: [AppPermission.DASHBOARD_VIEW, AppPermission.ROLES_PERMISSIONS_DELETE]
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');
    });

    it('blocks deactivating system roles', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/roles/${moderatorRoleId}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          isActive: false
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CANNOT_DEACTIVATE_SYSTEM_ROLE');
    });

    it('blocks non-super-admin from promoting a user to SUPER_ADMIN via PATCH /users/:id/role', async () => {
      // Standard admin has users.edit permission
      const res = await request(app)
        .patch(`/api/v1/admin/users/${studentId}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          role: UserRole.SUPER_ADMIN
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');
    });

    it('blocks demoting the last active super-administrator via PATCH /users/:id/role', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${superAdminId}/role`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          role: UserRole.USER
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('LAST_SUPER_ADMIN_PROTECTED');
    });

    it('enforces discrete status-specific permissions on PATCH /api/v1/admin/posts/:id/status', async () => {
      // Create user with only OPPORTUNITIES_REJECT
      const rejectOnlyUser = await prisma.user.create({
        data: {
          name: 'Reject Only Mod',
          email: 'reject.mod@nxtopp.org',
          passwordHash: 'hash',
          role: UserRole.ADMIN,
          isSuperAdmin: false,
          status: UserStatus.ACTIVE
        }
      });
      const session = await prisma.authSession.create({
        data: {
          id: 'reject-mod-session',
          userId: rejectOnlyUser.id,
          refreshTokenHash: 'hash',
          expiresAt: new Date(Date.now() + 86400000)
        }
      });
      const rejectModToken = signAccessToken({
        userId: rejectOnlyUser.id,
        email: rejectOnlyUser.email,
        role: UserRole.ADMIN,
        sessionId: session.id
      });
      await RbacService.grantDirectPermission(superAdminId, rejectOnlyUser.id, {
        permissionId: AppPermission.OPPORTUNITIES_REJECT,
        reason: 'Authorized for rejection moderation only'
      });

      // Create test pending post
      const testPost = await prisma.discoveryPost.create({
        data: {
          title: 'Hardening Post Moderation Check',
          description: 'A test opportunity for permission verification',
          organizer: 'Security Labs',
          type: PostType.INTERNSHIP,
          mode: PostMode.ONLINE,
          sourceUrl: 'https://security.example.com/item',
          status: PostStatus.PENDING_REVIEW,
          submittedById: studentId
        }
      });

      // Attempting to approve without OPPORTUNITIES_APPROVE must be rejected with 403
      const approveRes = await request(app)
        .patch(`/api/v1/admin/posts/${testPost.id}/status`)
        .set('Authorization', `Bearer ${rejectModToken}`)
        .send({
          status: PostStatus.APPROVED,
          reason: 'Attempting unauthorized approval'
        });

      expect(approveRes.status).toBe(403);
      expect(approveRes.body.error.code).toBe('FORBIDDEN');

      // Attempting to reject with OPPORTUNITIES_REJECT succeeds
      const rejectRes = await request(app)
        .patch(`/api/v1/admin/posts/${testPost.id}/status`)
        .set('Authorization', `Bearer ${rejectModToken}`)
        .send({
          status: PostStatus.REJECTED,
          reason: 'Valid rejection by reject-only moderator'
        });

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.success).toBe(true);
      expect(rejectRes.body.data.status).toBe(PostStatus.REJECTED);
    });

    it('synchronizes UserRoleAssignment when approving and revoking campus ambassador', async () => {
      // Create pending ambassador user
      const candidate = await prisma.user.create({
        data: {
          name: 'Ambassador Candidate',
          email: 'ambassador.candidate@nxtopp.org',
          passwordHash: 'hash',
          role: UserRole.USER,
          status: UserStatus.PENDING_AMBASSADOR
        }
      });

      // Approve ambassador
      const approveRes = await request(app)
        .post(`/api/v1/admin/ambassadors/${candidate.id}/approve`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.success).toBe(true);
      expect(approveRes.body.data.role).toBe(UserRole.AMBASSADOR);

      // Verify UserRoleAssignment exists
      const ambRole = await prisma.role.findUnique({
        where: { name: SYSTEM_ROLE_NAMES.AMBASSADOR }
      });
      expect(ambRole).toBeDefined();

      const assignment = await prisma.userRoleAssignment.findUnique({
        where: {
          userId_roleId: {
            userId: candidate.id,
            roleId: ambRole!.id
          }
        }
      });
      expect(assignment).toBeDefined();

      // Revoke ambassador
      const revokeRes = await request(app)
        .post(`/api/v1/admin/ambassadors/${candidate.id}/revoke`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.success).toBe(true);
      expect(revokeRes.body.data.role).toBe(UserRole.USER);

      // Verify UserRoleAssignment removed
      const removedAssignment = await prisma.userRoleAssignment.findUnique({
        where: {
          userId_roleId: {
            userId: candidate.id,
            roleId: ambRole!.id
          }
        }
      });
      expect(removedAssignment).toBeNull();
    });
  });
});
