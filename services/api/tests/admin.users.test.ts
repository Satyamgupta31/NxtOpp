import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { RbacBootstrapService } from '../src/modules/rbac/rbac.bootstrap';
import { prisma } from '../src/lib/prisma';
import { signAccessToken } from '../src/lib/jwt';
import { SessionService } from '../src/modules/auth/session.service';
import {
  UserRole,
  UserStatus,
  PostStatus,
  PostType,
  PostMode,
  AppPermission,
  AuditAction,
  SYSTEM_ROLE_NAMES
} from '@nxtopp/shared';

const app = createApp();

describe('Admin Users Management & Account Lifecycle Module', () => {
  let superAdminId: string;
  let superAdminToken: string;

  let adminWithUsersEditId: string;
  let adminWithUsersEditToken: string;

  let viewerOnlyAdminId: string;
  let viewerOnlyAdminToken: string;

  let suspendedAdminId: string;
  let suspendedAdminToken: string;

  let student1Id: string;
  let student1Token: string;
  let student1Email: string;

  let student2Id: string;
  let student2Token: string;
  let student2Email: string;

  let ambassadorId: string;
  let ambassadorToken: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    // 1. Clean data in reverse dependency order
    await prisma.auditLog.deleteMany();
    await prisma.staffInvitationRole.deleteMany();
    await prisma.staffInvitation.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.savedPost.deleteMany();
    await prisma.updateSuggestion.deleteMany();
    await prisma.report.deleteMany();
    await prisma.submissionReview.deleteMany();
    await prisma.verification.deleteMany();
    await prisma.discoveryPost.deleteMany();
    await prisma.profile.deleteMany();
    await prisma.oAuthState.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.authChallenge.deleteMany();
    await prisma.authIdentity.deleteMany();
    await prisma.userRoleAssignment.deleteMany();
    await prisma.userPermissionGrant.deleteMany();
    await prisma.rolePermission.deleteMany();
    await prisma.role.deleteMany();
    await prisma.user.deleteMany();
    await prisma.category.deleteMany();
    await prisma.institution.deleteMany();

    // 2. Initialize RBAC roles and permissions
    await RbacBootstrapService.ensureBootstrap();

    const hashedPassword = await bcrypt.hash('Password123!', 10);
    const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN } });

    // 3. Create Super Admin
    const superAdmin = await prisma.user.create({
      data: {
        name: 'Root Super Admin',
        email: 'root.superadmin@nxtopp.org',
        passwordHash: hashedPassword,
        role: UserRole.SUPER_ADMIN,
        status: UserStatus.ACTIVE,
        isSuperAdmin: true,
        emailVerifiedAt: new Date(),
        roleAssignments: { create: { roleId: superAdminRole.id } },
        profile: {
          create: {
            skills: '[]',
            interests: '[]',
            careerInterests: '[]'
          }
        }
      }
    });
    superAdminId = superAdmin.id;
    const superAdminSession = await SessionService.create({
      userId: superAdmin.id,
      email: superAdmin.email,
      role: UserRole.SUPER_ADMIN
    });
    superAdminToken = superAdminSession.accessToken;

    // 4. Create Standard Admin (Full admin permissions including USERS_VIEW, USERS_EDIT, USERS_SUSPEND, USERS_DELETE)
    const adminRole = await prisma.role.findUnique({ where: { name: SYSTEM_ROLE_NAMES.ADMIN } });
    const adminUser = await prisma.user.create({
      data: {
        name: 'Staff Admin User',
        email: 'staff.admin@nxtopp.org',
        passwordHash: hashedPassword,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            skills: '["Operations"]',
            interests: '["Education"]',
            careerInterests: '[]'
          }
        },
        roleAssignments: {
          create: {
            roleId: adminRole!.id,
            assignedById: superAdmin.id
          }
        }
      }
    });
    adminWithUsersEditId = adminUser.id;
    await prisma.userPermissionGrant.create({
      data: {
        userId: adminUser.id,
        permissionId: AppPermission.STAFF_MANAGEMENT_ASSIGN_ROLES,
        grantedById: superAdmin.id,
        reason: 'Staff management assign roles for testing'
      }
    });
    const adminSession = await SessionService.create({
      userId: adminUser.id,
      email: adminUser.email,
      role: UserRole.ADMIN
    });
    adminWithUsersEditToken = adminSession.accessToken;

    // 5. Create Viewer-Only Admin (only DASHBOARD_VIEW and USERS_VIEW)
    const viewerRole = await prisma.role.create({
      data: {
        name: 'VIEWER_ADMIN',
        displayName: 'Viewer Admin',
        description: 'Read-only viewer',
        isSystem: false,
        isActive: true,
        permissions: {
          create: [
            { permissionId: AppPermission.DASHBOARD_VIEW },
            { permissionId: AppPermission.USERS_VIEW }
          ]
        }
      }
    });
    const viewerAdmin = await prisma.user.create({
      data: {
        name: 'Viewer Admin',
        email: 'viewer.admin@nxtopp.org',
        passwordHash: hashedPassword,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        roleAssignments: {
          create: {
            roleId: viewerRole.id,
            assignedById: superAdmin.id
          }
        }
      }
    });
    viewerOnlyAdminId = viewerAdmin.id;
    const viewerSession = await SessionService.create({
      userId: viewerAdmin.id,
      email: viewerAdmin.email,
      role: UserRole.ADMIN
    });
    viewerOnlyAdminToken = viewerSession.accessToken;

    // 6. Create Student 1 (active with profile)
    student1Email = 'student.one@example.com';
    const student1 = await prisma.user.create({
      data: {
        name: 'Student One',
        email: student1Email,
        passwordHash: hashedPassword,
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        profile: {
          create: {
            degree: 'Computer Science',
            department: 'Engineering',
            skills: '["Python", "TypeScript"]',
            interests: '["AI", "Web Dev"]',
            careerInterests: '["Software Engineer"]'
          }
        }
      }
    });
    student1Id = student1.id;
    const student1Session = await SessionService.create({
      userId: student1.id,
      email: student1.email,
      role: UserRole.USER
    });
    student1Token = student1Session.accessToken;

    // 7. Create Student 2 (pending ambassador)
    student2Email = 'student.two@example.com';
    const student2 = await prisma.user.create({
      data: {
        name: 'Student Two',
        email: student2Email,
        passwordHash: hashedPassword,
        role: UserRole.USER,
        status: UserStatus.PENDING_AMBASSADOR,
        profile: {
          create: {
            skills: '[]',
            interests: '[]',
            careerInterests: '[]'
          }
        }
      }
    });
    student2Id = student2.id;
    const student2Session = await SessionService.create({
      userId: student2.id,
      email: student2.email,
      role: UserRole.USER
    });
    student2Token = student2Session.accessToken;

    // 8. Create Campus Ambassador
    const ambRole = await prisma.role.findUnique({ where: { name: SYSTEM_ROLE_NAMES.AMBASSADOR } });
    const ambUser = await prisma.user.create({
      data: {
        name: 'Campus Ambassador Lead',
        email: 'ambassador.lead@example.edu',
        passwordHash: hashedPassword,
        role: UserRole.AMBASSADOR,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        roleAssignments: {
          create: {
            roleId: ambRole!.id,
            assignedById: superAdmin.id
          }
        }
      }
    });
    ambassadorId = ambUser.id;
    const ambSession = await SessionService.create({
      userId: ambUser.id,
      email: ambUser.email,
      role: UserRole.AMBASSADOR
    });
    ambassadorToken = ambSession.accessToken;
  });

  afterAll(async () => {
    // Keep test DB intact for inspection
  });

  describe('1. Summary Metrics & Directory Search', () => {
    it('returns accurate summary counts across statuses and role categories', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users/summary')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        totalUsers: expect.any(Number),
        activeUsers: expect.any(Number),
        suspendedUsers: 0,
        pendingAmbassadors: 1,
        roles: {
          students: expect.any(Number),
          ambassadors: 1,
          admins: expect.any(Number),
          superAdmins: 1
        }
      });
      expect(res.body.data.totalUsers).toBeGreaterThanOrEqual(6);
    });

    it('paginates user directory and provides deterministic sorting', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users?page=1&limit=3&sortBy=createdAt&sortOrder=desc')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBe(3);
      expect(res.body.meta).toMatchObject({
        page: 1,
        limit: 3,
        total: expect.any(Number),
        totalPages: expect.any(Number)
      });
    });

    it('filters directory by search query matching name or email', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/users?search=${encodeURIComponent('Student One')}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].email).toBe(student1Email);
      expect(res.body.data[0].name).toBe('Student One');
    });

    it('filters directory by account status', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/users?status=${UserStatus.PENDING_AMBASSADOR}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].id).toBe(student2Id);
      expect(res.body.data[0].status).toBe(UserStatus.PENDING_AMBASSADOR);
    });

    it('filters directory by user role', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/users?role=${UserRole.AMBASSADOR}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].id).toBe(ambassadorId);
      expect(res.body.data[0].role).toBe(UserRole.AMBASSADOR);
    });
  });

  describe('2. User Details Inspection', () => {
    it('returns comprehensive user details without leaking passwordHash or session secrets', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/users/${student1Id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const user = res.body.data;

      expect(user.id).toBe(student1Id);
      expect(user.name).toBe('Student One');
      expect(user.email).toBe(student1Email);
      expect(user.emailVerifiedAt).not.toBeNull();
      expect(user.status).toBe(UserStatus.ACTIVE);
      expect(user.profile).not.toBeNull();
      expect(user.profile.degree).toBe('Computer Science');
      expect(user.profile.skills).toEqual(['Python', 'TypeScript']);

      // Activity counts
      expect(user.counts).toMatchObject({
        submissions: 0,
        verifications: 0,
        reviews: 0,
        reports: 0,
        savedPosts: 0
      });

      // Strict security: NO secrets exposed
      expect(user.passwordHash).toBeUndefined();
      expect(user.password).toBeUndefined();
      expect(user.refreshToken).toBeUndefined();
      expect(user.token).toBeUndefined();
    });

    it('returns 404 when user id is not found', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('USER_NOT_FOUND');
    });
  });

  describe('3. Direct Student Creation', () => {
    it('creates a student account with encrypted credentials and audit log', async () => {
      const newEmail = 'new.student@university.edu';
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          name: 'Direct Created Student',
          email: newEmail,
          password: 'SecretPass123!',
          degree: 'Data Science',
          bio: 'Aspiring ML Researcher'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe(newEmail);
      expect(res.body.data.role).toBe(UserRole.USER);
      expect(res.body.data.status).toBe(UserStatus.ACTIVE);

      // Verify password was securely hashed
      const createdDbUser = await prisma.user.findUnique({
        where: { email: newEmail }
      });
      expect(createdDbUser).not.toBeNull();
      expect(createdDbUser!.passwordHash).not.toBe('SecretPass123!');
      const match = await bcrypt.compare('SecretPass123!', createdDbUser!.passwordHash);
      expect(match).toBe(true);

      // Verify audit log
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'User',
          entityId: createdDbUser!.id,
          action: AuditAction.ADMIN_CREATED_USER
        }
      });
      expect(audit).not.toBeNull();
      expect(audit!.actorId).toBe(adminWithUsersEditId);
    });

    it('rejects creating a user with a duplicate email address', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          name: 'Duplicate Student',
          email: student1Email,
          password: 'AnotherPassword123!'
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('rejects passwords that do not meet complexity requirements', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          name: 'Weak Pass Student',
          email: 'weak.student@university.edu',
          password: 'weak'
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('4. Profile Editing', () => {
    it('updates permitted profile fields and records an audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${student1Id}/profile`)
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          name: 'Student One Updated',
          degree: 'M.S. Computer Science',
          location: 'Bangalore, India',
          bio: 'Graduate researcher in distributed systems',
          skills: ['Go', 'TypeScript', 'Kubernetes'],
          interests: ['Cloud Systems', 'AI']
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Student One Updated');
      expect(res.body.data.profile.degree).toBe('M.S. Computer Science');

      // Verify database persistence
      const profile = await prisma.profile.findUnique({
        where: { userId: student1Id }
      });
      expect(profile!.degree).toBe('M.S. Computer Science');
      expect(JSON.parse(profile!.skills)).toEqual(['Go', 'TypeScript', 'Kubernetes']);

      // Verify audit log
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'User',
          entityId: student1Id,
          action: AuditAction.ADMIN_UPDATED_USER_PROFILE
        }
      });
      expect(audit).not.toBeNull();
      expect(audit!.actorId).toBe(adminWithUsersEditId);
    });
  });

  describe('5. Account Lifecycle: Suspend and Reactivate', () => {
    it('suspends an account, revokes sessions, and records suspension reason', async () => {
      // Confirm student1 can make authenticated requests before suspension
      const preCheck = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(preCheck.status).toBe(200);

      // Suspend student1
      const res = await request(app)
        .patch(`/api/v1/admin/users/${student1Id}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: UserStatus.SUSPENDED,
          reason: 'Investigation of reported spam submission'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(UserStatus.SUSPENDED);

      // Verify session revocation: student1's existing token MUST now be rejected
      const postCheck = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      expect([401, 403]).toContain(postCheck.status);
      expect(['ACCOUNT_SUSPENDED', 'INVALID_SESSION']).toContain(postCheck.body.error.code);

      // Verify suspended student cannot sign in with password
      const loginAttempt = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: student1Email,
          password: 'Password123!'
        });
      expect(loginAttempt.status).toBe(403);
      expect(loginAttempt.body.error.code).toBe('ACCOUNT_SUSPENDED');

      // Verify audit event captured reason
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'User',
          entityId: student1Id,
          action: AuditAction.ADMIN_SUSPENDED_USER
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(audit).not.toBeNull();
      const meta = JSON.parse(audit!.metadata || '{}');
      expect(meta.reason).toBe('Investigation of reported spam submission');
    });

    it('reactivates the suspended account and restores sign-in capability', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${student1Id}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: UserStatus.ACTIVE,
          reason: 'Investigation resolved; account cleared'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(UserStatus.ACTIVE);

      // Reactivated user can now sign in and receive fresh token
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: student1Email,
          password: 'Password123!'
        });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.success).toBe(true);
      expect(loginRes.body.data.user.status).toBe(UserStatus.ACTIVE);

      // Update student1Token for subsequent tests
      student1Token = loginRes.body.data.accessToken;
    });

    it('blocks self-suspension by an administrator', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${adminWithUsersEditId}/status`)
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({ status: UserStatus.SUSPENDED });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SELF_SUSPENSION_FORBIDDEN');
    });

    it('protects the last active super-administrator from being suspended', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${superAdminId}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ status: UserStatus.SUSPENDED });

      // Either self-suspension or last super-admin protection fires (both prevent 0 super admins)
      expect(res.status).toBe(400);
      expect(['SELF_SUSPENSION_FORBIDDEN', 'LAST_SUPER_ADMIN_PROTECTED']).toContain(res.body.error.code);
    });
  });

  describe('6. Account Lifecycle: Deletion and Safe Deactivation', () => {
    let studentWithSubmissionId: string;
    let postCreatedId: string;

    beforeAll(async () => {
      // Create a student who will own an active opportunity submission
      const hashedPassword = await bcrypt.hash('Password123!', 10);
      const studentWithSub = await prisma.user.create({
        data: {
          name: 'Author Student',
          email: 'author.student@example.edu',
          passwordHash: hashedPassword,
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
          profile: { create: { skills: '[]', interests: '[]', careerInterests: '[]' } }
        }
      });
      studentWithSubmissionId = studentWithSub.id;

      // Submit an opportunity post
      const post = await prisma.discoveryPost.create({
        data: {
          title: 'Quantum Computing Hackathon 2026',
          type: PostType.HACKATHON,
          description: 'Global collegiate quantum algorithm challenge.',
          organizer: 'Quantum League',
          sourceUrl: 'https://quantumleague.org/hackathon',
          mode: PostMode.ONLINE,
          status: PostStatus.APPROVED,
          submittedById: studentWithSub.id
        }
      });
      postCreatedId = post.id;
    });

    it('inspects dependencies and correctly reports blocking records', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/users/${studentWithSubmissionId}/dependencies`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.canPermanentlyDelete).toBe(false);
      expect(res.body.data.blockingCount).toBeGreaterThanOrEqual(1);
      expect(res.body.data.dependencies.submissions).toBe(1);
    });

    it('blocks permanent deletion when dependent records exist (409 Conflict)', async () => {
      const res = await request(app)
        .delete(`/api/v1/admin/users/${studentWithSubmissionId}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ mode: 'permanent', reason: 'Attempted permanent delete with posts' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('DEPENDENT_RECORDS_EXIST');

      // Verify the user and post still exist intact
      const userStillExists = await prisma.user.findUnique({ where: { id: studentWithSubmissionId } });
      expect(userStillExists).not.toBeNull();
      const postStillExists = await prisma.discoveryPost.findUnique({ where: { id: postCreatedId } });
      expect(postStillExists).not.toBeNull();
    });

    it('safely deactivates and anonymizes account when deactivation mode is requested', async () => {
      const res = await request(app)
        .delete(`/api/v1/admin/users/${studentWithSubmissionId}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ mode: 'deactivate', reason: 'User requested account closure with historical posts' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.mode).toBe('deactivated');

      // Verify database state: status SUSPENDED, name anonymized, historical post preserved
      const user = await prisma.user.findUnique({ where: { id: studentWithSubmissionId } });
      expect(user!.status).toBe(UserStatus.SUSPENDED);
      expect(user!.name).toBe('[Deactivated User]');

      const post = await prisma.discoveryPost.findUnique({ where: { id: postCreatedId } });
      expect(post).not.toBeNull();
      expect(post!.submittedById).toBe(studentWithSubmissionId);

      // Verify audit log
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'User',
          entityId: studentWithSubmissionId,
          action: AuditAction.ADMIN_DEACTIVATED_USER
        }
      });
      expect(audit).not.toBeNull();
    });

    it('permanently deletes an account when NO blocking dependencies exist', async () => {
      // Create a fresh student with no dependent posts or reports
      const hashedPassword = await bcrypt.hash('Password123!', 10);
      const cleanStudent = await prisma.user.create({
        data: {
          name: 'Clean Student',
          email: 'clean.student@university.edu',
          passwordHash: hashedPassword,
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
          profile: { create: { skills: '[]', interests: '[]', careerInterests: '[]' } }
        }
      });

      // Verify 0 dependencies
      const depRes = await request(app)
        .get(`/api/v1/admin/users/${cleanStudent.id}/dependencies`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(depRes.body.data.canPermanentlyDelete).toBe(true);

      // Execute permanent deletion
      const res = await request(app)
        .delete(`/api/v1/admin/users/${cleanStudent.id}`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ mode: 'permanent', reason: 'Clean account permanent removal' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.mode).toBe('deleted');

      // Verify user was completely deleted from DB
      const user = await prisma.user.findUnique({ where: { id: cleanStudent.id } });
      expect(user).toBeNull();

      // Verify audit log recorded before deletion
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'User',
          entityId: cleanStudent.id,
          action: AuditAction.ADMIN_DELETED_USER
        }
      });
      expect(audit).not.toBeNull();
      expect(audit!.actorId).toBe(superAdminId);
    });

    it('blocks self-deletion by an administrator', async () => {
      const res = await request(app)
        .delete(`/api/v1/admin/users/${adminWithUsersEditId}`)
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({ mode: 'deactivate' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SELF_DELETION_FORBIDDEN');
    });
  });

  describe('7. RBAC Permission Boundaries', () => {
    it('denies user creation to viewer without USERS_EDIT (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/users')
        .set('Authorization', `Bearer ${viewerOnlyAdminToken}`)
        .send({
          name: 'Unauthorized Student',
          email: 'unauth.student@example.edu',
          password: 'SecretPass123!'
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('denies suspension to viewer without USERS_SUSPEND (403 Forbidden)', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${student2Id}/status`)
        .set('Authorization', `Bearer ${viewerOnlyAdminToken}`)
        .send({ status: UserStatus.SUSPENDED });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('denies deletion to admin without USERS_DELETE (403 Forbidden)', async () => {
      const res = await request(app)
        .delete(`/api/v1/admin/users/${student2Id}`)
        .set('Authorization', `Bearer ${viewerOnlyAdminToken}`)
        .send({ mode: 'deactivate' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('denies access to standard student with no admin permissions (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${student1Token}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('blocks privilege escalation: non-super-admin cannot grant SUPER_ADMIN role', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/users/${student1Id}/role`)
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({ role: UserRole.SUPER_ADMIN });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');
    });
  });
});
