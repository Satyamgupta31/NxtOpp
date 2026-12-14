import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { RbacBootstrapService } from '../src/modules/rbac/rbac.bootstrap';
import { prisma } from '../src/lib/prisma';
import { signAccessToken } from '../src/lib/jwt';
import {
  UserRole,
  UserStatus,
  NotificationType,
  PostStatus,
  PostType,
  PostMode,
  ReportReason,
  ReportStatus
} from '@nxtopp/shared';

const app = createApp();

describe('Notifications System & Event Triggers End-to-End Suite', () => {
  let superAdminId: string;
  let superAdminToken: string;

  let ambassadorId: string;
  let ambassadorToken: string;

  let student1Id: string;
  let student1Token: string;

  let student2Id: string;
  let student2Token: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    // 1. Clean previous data
    await prisma.auditLog.deleteMany();
    await prisma.staffInvitationRole.deleteMany();
    await prisma.staffInvitation.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.savedPost.deleteMany();
    await prisma.updateSuggestion.deleteMany();
    await prisma.submissionReview.deleteMany();
    await prisma.verification.deleteMany();
    await prisma.report.deleteMany();
    await prisma.discoveryPost.deleteMany();
    await prisma.profile.deleteMany();
    await prisma.authIdentity.deleteMany();
    await prisma.authChallenge.deleteMany();
    await prisma.oAuthState.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.userPermissionGrant.deleteMany();
    await prisma.userRoleAssignment.deleteMany();
    await prisma.rolePermission.deleteMany();
    await prisma.role.deleteMany();
    await prisma.user.deleteMany();

    await RbacBootstrapService.ensureBootstrap();

    const passwordHash = await bcrypt.hash('Password123!', 10);
    const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'SUPER_ADMIN' } });
    const ambassadorRole = await prisma.role.findUniqueOrThrow({ where: { name: 'AMBASSADOR' } });

    // 2. Super Admin
    const superAdmin = await prisma.user.create({
      data: {
        name: 'Super Administrator',
        email: 'superadmin.notifs@nxtopp.org',
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        isSuperAdmin: true,
        status: UserStatus.ACTIVE,
        roleAssignments: { create: { roleId: superAdminRole.id } }
      }
    });
    superAdminId = superAdmin.id;
    await prisma.authSession.create({
      data: {
        id: 'notif-sa-session',
        userId: superAdminId,
        refreshTokenHash: 'hash-sa',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    superAdminToken = signAccessToken({
      userId: superAdminId,
      email: 'superadmin.notifs@nxtopp.org',
      role: UserRole.SUPER_ADMIN,
      sessionId: 'notif-sa-session'
    });

    // 3. Ambassador
    const ambassador = await prisma.user.create({
      data: {
        name: 'Campus Ambassador',
        email: 'ambassador.notifs@nxtopp.org',
        passwordHash,
        role: UserRole.AMBASSADOR,
        status: UserStatus.ACTIVE,
        roleAssignments: { create: { roleId: ambassadorRole.id } }
      }
    });
    ambassadorId = ambassador.id;
    await prisma.authSession.create({
      data: {
        id: 'notif-amb-session',
        userId: ambassadorId,
        refreshTokenHash: 'hash-amb',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    ambassadorToken = signAccessToken({
      userId: ambassadorId,
      email: 'ambassador.notifs@nxtopp.org',
      role: UserRole.AMBASSADOR,
      sessionId: 'notif-amb-session'
    });

    // 4. Student 1
    const student1 = await prisma.user.create({
      data: {
        name: 'Alex Rivera',
        email: 'alex.rivera@nxtopp.org',
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });
    student1Id = student1.id;
    await prisma.authSession.create({
      data: {
        id: 'notif-st1-session',
        userId: student1Id,
        refreshTokenHash: 'hash-st1',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    student1Token = signAccessToken({
      userId: student1Id,
      email: 'alex.rivera@nxtopp.org',
      role: UserRole.USER,
      sessionId: 'notif-st1-session'
    });

    // 5. Student 2
    const student2 = await prisma.user.create({
      data: {
        name: 'Samantha Lee',
        email: 'samantha.lee@nxtopp.org',
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });
    student2Id = student2.id;
    await prisma.authSession.create({
      data: {
        id: 'notif-st2-session',
        userId: student2Id,
        refreshTokenHash: 'hash-st2',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    student2Token = signAccessToken({
      userId: student2Id,
      email: 'samantha.lee@nxtopp.org',
      role: UserRole.USER,
      sessionId: 'notif-st2-session'
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. Notifications API Security & Recipient Isolation', () => {
    it('rejects unauthenticated requests to notifications endpoints with 401', async () => {
      const resUnread = await request(app).get('/api/v1/notifications/unread-count');
      expect(resUnread.status).toBe(401);

      const resList = await request(app).get('/api/v1/notifications');
      expect(resList.status).toBe(401);

      const resMark = await request(app).patch('/api/v1/notifications/dummy-id/read');
      expect(resMark.status).toBe(401);

      const resMarkAll = await request(app).post('/api/v1/notifications/mark-all-read');
      expect(resMarkAll.status).toBe(401);
    });

    it('returns empty notification list and 0 unread count for user with no notifications', async () => {
      const countRes = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(countRes.status).toBe(200);
      expect(countRes.body.success).toBe(true);
      expect(countRes.body.data.unreadCount).toBe(0);

      const listRes = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.success).toBe(true);
      expect(listRes.body.data).toEqual([]);
      expect(listRes.body.meta.total).toBe(0);
      expect(listRes.body.meta.unreadCount).toBe(0);
    });

    it('creates notifications for Student 1 and verifies Student 2 cannot view them', async () => {
      // Seed 3 notifications for Student 1
      await prisma.notification.createMany({
        data: [
          {
            userId: student1Id,
            type: NotificationType.SYSTEM_ANNOUNCEMENT,
            title: 'Welcome to NxtOpp!',
            message: 'Discover scholarships and hackathons tailored to your interests.',
            link: '/explore'
          },
          {
            userId: student1Id,
            type: NotificationType.POST_APPROVED,
            title: 'Your Internship Submission is Live!',
            message: 'Your opportunity submission was reviewed and approved.',
            link: '/discoveries/post-101'
          },
          {
            userId: student1Id,
            type: NotificationType.DEADLINE_APPROACHING,
            title: 'Deadline Approaching',
            message: 'A saved grant opportunity deadline is in 3 days.',
            link: '/discoveries/post-202'
          }
        ]
      });

      // Seed 1 notification for Student 2
      await prisma.notification.create({
        data: {
          userId: student2Id,
          type: NotificationType.SYSTEM,
          title: 'Hello Student 2',
          message: 'Welcome message for student 2 only.'
        }
      });

      // Check Student 1 unread count: should be 3
      const countSt1 = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(countSt1.status).toBe(200);
      expect(countSt1.body.data.unreadCount).toBe(3);

      // Check Student 2 unread count: should be 1
      const countSt2 = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${student2Token}`);
      expect(countSt2.status).toBe(200);
      expect(countSt2.body.data.unreadCount).toBe(1);

      // Check Student 1 list: should see only their 3 notifications
      const listSt1 = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(listSt1.status).toBe(200);
      expect(listSt1.body.data).toHaveLength(3);
      expect(listSt1.body.meta.total).toBe(3);
      expect(listSt1.body.meta.unreadCount).toBe(3);
      expect(listSt1.body.data.every((n: any) => n.userId === student1Id)).toBe(true);

      // Check Student 2 list: should see only their 1 notification
      const listSt2 = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student2Token}`);
      expect(listSt2.status).toBe(200);
      expect(listSt2.body.data).toHaveLength(1);
      expect(listSt2.body.data[0].userId).toBe(student2Id);
    });
  });

  describe('2. Pagination, Read Lifecycle & Filtering', () => {
    it('supports pagination with page and limit parameters', async () => {
      const page1 = await request(app)
        .get('/api/v1/notifications?page=1&limit=2')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(page1.status).toBe(200);
      expect(page1.body.data).toHaveLength(2);
      expect(page1.body.meta.page).toBe(1);
      expect(page1.body.meta.limit).toBe(2);
      expect(page1.body.meta.total).toBe(3);
      expect(page1.body.meta.totalPages).toBe(2);

      const page2 = await request(app)
        .get('/api/v1/notifications?page=2&limit=2')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(page2.status).toBe(200);
      expect(page2.body.data).toHaveLength(1);
      expect(page2.body.meta.page).toBe(2);
    });

    it('marks a single notification as read and returns updated unread count', async () => {
      const list = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      const targetNotif = list.body.data[0];

      // Mark target notification as read
      const markRes = await request(app)
        .patch(`/api/v1/notifications/${targetNotif.id}/read`)
        .set('Authorization', `Bearer ${student1Token}`);
      expect(markRes.status).toBe(200);
      expect(markRes.body.success).toBe(true);
      expect(markRes.body.data.unreadCount).toBe(2);

      // Verify unread count endpoint returns 2
      const countRes = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(countRes.body.data.unreadCount).toBe(2);

      // Verify unreadOnly filter returns only 2 unread items
      const unreadList = await request(app)
        .get('/api/v1/notifications?unreadOnly=true')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(unreadList.status).toBe(200);
      expect(unreadList.body.data).toHaveLength(2);
      expect(unreadList.body.data.every((n: any) => n.readAt === null)).toBe(true);
    });

    it('blocks Student 2 from marking Student 1 notification as read', async () => {
      const listSt1 = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      const targetNotif = listSt1.body.data[1]; // unread notification of Student 1

      // Student 2 attempts to mark Student 1's notification
      const markRes = await request(app)
        .patch(`/api/v1/notifications/${targetNotif.id}/read`)
        .set('Authorization', `Bearer ${student2Token}`);
      expect(markRes.status).toBe(200); // updateMany completes safely with 0 matched rows

      // Verify Student 1's notification is STILL unread
      const verifySt1 = await prisma.notification.findUnique({ where: { id: targetNotif.id } });
      expect(verifySt1?.readAt).toBeNull();
    });

    it('marks all notifications as read for calling user only', async () => {
      const markAllRes = await request(app)
        .post('/api/v1/notifications/mark-all-read')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(markAllRes.status).toBe(200);
      expect(markAllRes.body.data.unreadCount).toBe(0);

      // Verify Student 1 now has 0 unread
      const countSt1 = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${student1Token}`);
      expect(countSt1.body.data.unreadCount).toBe(0);

      // Verify Student 2's unread count is UNTOUCHED (still 1)
      const countSt2 = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', `Bearer ${student2Token}`);
      expect(countSt2.body.data.unreadCount).toBe(1);
    });

    it('deletes notification with recipient isolation', async () => {
      const listSt1 = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student1Token}`);
      const notifToDelete = listSt1.body.data[0];

      // Student 2 attempts to delete Student 1's notification
      await request(app)
        .delete(`/api/v1/notifications/${notifToDelete.id}`)
        .set('Authorization', `Bearer ${student2Token}`);

      // Ensure notification was not deleted
      let check = await prisma.notification.findUnique({ where: { id: notifToDelete.id } });
      expect(check).not.toBeNull();

      // Student 1 deletes their own notification
      const deleteRes = await request(app)
        .delete(`/api/v1/notifications/${notifToDelete.id}`)
        .set('Authorization', `Bearer ${student1Token}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.success).toBe(true);

      check = await prisma.notification.findUnique({ where: { id: notifToDelete.id } });
      expect(check).toBeNull();
    });
  });

  describe('3. Event-Driven Notification Triggers', () => {
    let testPostId: string;

    beforeEach(async () => {
      // Create a test post submitted by Student 1
      const post = await prisma.discoveryPost.create({
        data: {
          title: 'Quantum Computing Internship Summer 2026',
          type: PostType.INTERNSHIP,
          description: 'A paid research internship at MIT Quantum Lab.',
          organizer: 'MIT Research Lab',
          sourceUrl: 'https://mit.edu/quantum-lab',
          mode: PostMode.HYBRID,
          status: PostStatus.PENDING_REVIEW,
          submittedById: student1Id,
          tags: JSON.stringify(['quantum', 'physics', 'internship'])
        }
      });
      testPostId = post.id;
    });

    it('triggers in-app notification when administrator approves opportunity', async () => {
      const beforeCount = await prisma.notification.count({
        where: { userId: student1Id, type: NotificationType.POST_APPROVED }
      });

      const res = await request(app)
        .patch(`/api/v1/admin/posts/${testPostId}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: PostStatus.APPROVED,
          reason: 'Verified with university coordinator'
        });
      expect(res.status).toBe(200);

      const afterNotif = await prisma.notification.findFirst({
        where: {
          userId: student1Id,
          type: NotificationType.POST_APPROVED
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(afterNotif).not.toBeNull();
      expect(afterNotif?.title).toContain('Opportunity Approved');
      expect(afterNotif?.message).toContain('Quantum Computing Internship Summer 2026');
      expect(afterNotif?.link).toBe(`/discoveries/${testPostId}`);
    });

    it('triggers in-app notification when administrator requests changes on opportunity', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/posts/${testPostId}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: PostStatus.CHANGES_REQUESTED,
          reason: 'Please provide exact application deadline date.'
        });
      expect(res.status).toBe(200);

      const notif = await prisma.notification.findFirst({
        where: {
          userId: student1Id,
          type: NotificationType.POST_CHANGES_REQUESTED
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(notif).not.toBeNull();
      expect(notif?.title).toContain('Changes Requested');
      expect(notif?.message).toContain('Please provide exact application deadline date');
      expect(notif?.link).toBe('/contributions');
    });

    it('triggers in-app notification when administrator rejects opportunity', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/posts/${testPostId}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: PostStatus.REJECTED,
          reason: 'Duplicate of existing verified opportunity.'
        });
      expect(res.status).toBe(200);

      const notif = await prisma.notification.findFirst({
        where: {
          userId: student1Id,
          type: NotificationType.POST_REJECTED
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(notif).not.toBeNull();
      expect(notif?.title).toContain('Opportunity Not Approved');
      expect(notif?.message).toContain('Duplicate of existing verified opportunity');
    });

    it('triggers in-app notification when campus ambassador approves submission', async () => {
      const res = await request(app)
        .post(`/api/v1/ambassador/reviews/${testPostId}/approve`)
        .set('Authorization', `Bearer ${ambassadorToken}`)
        .send({
          notes: 'Verified via department website'
        });
      expect(res.status).toBe(200);

      const notif = await prisma.notification.findFirst({
        where: {
          userId: student1Id,
          type: NotificationType.SUBMISSION_APPROVED
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(notif).not.toBeNull();
      expect(notif?.title).toContain('Your Discovery is Live');
      expect(notif?.message).toContain('Quantum Computing Internship Summer 2026');
      expect(notif?.link).toBe(`/discoveries/${testPostId}`);
    });

    it('triggers in-app notification when report is resolved by administrator', async () => {
      // Student 2 reports Student 1's post
      const report = await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: student2Id,
          reason: ReportReason.INCORRECT_INFO,
          description: 'The location is remote, not hybrid.',
          status: ReportStatus.PENDING
        }
      });

      // Admin resolves the report
      const res = await request(app)
        .patch(`/api/v1/admin/reports/${report.id}/status`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: ReportStatus.RESOLVED,
          notes: 'Updated location mode to remote and informed student.'
        });
      expect(res.status).toBe(200);

      // Student 2 (the reporter) should receive an in-app notification
      const reporterNotif = await prisma.notification.findFirst({
        where: {
          userId: student2Id,
          type: NotificationType.SYSTEM
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(reporterNotif).not.toBeNull();
      expect(reporterNotif?.title).toBe('Update on Your Report');
      expect(reporterNotif?.message).toContain('Quantum Computing Internship Summer 2026');
    });

    it('triggers in-app notification when student is approved as ambassador', async () => {
      // Student 1 status is pending ambassador
      await prisma.user.update({
        where: { id: student1Id },
        data: { status: UserStatus.PENDING_AMBASSADOR }
      });

      const res = await request(app)
        .post(`/api/v1/admin/ambassadors/${student1Id}/approve`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(res.status).toBe(200);

      const ambNotif = await prisma.notification.findFirst({
        where: {
          userId: student1Id,
          type: NotificationType.SYSTEM,
          link: '/ambassador'
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(ambNotif).not.toBeNull();
      expect(ambNotif?.title).toContain('Ambassador Application Approved');
    });
  });
});
