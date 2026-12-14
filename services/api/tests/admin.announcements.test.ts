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
  AppPermission,
  AuditAction
} from '@nxtopp/shared';
import { setEmailDeliveryTransportForTesting } from '../src/modules/auth/email-delivery';

const app = createApp();

describe('Admin Announcements & Email-First Communication Module', () => {
  let superAdminId: string;
  let superAdminToken: string;

  let adminWithUsersEditId: string;
  let adminWithUsersEditToken: string;

  let viewerOnlyAdminId: string;
  let viewerOnlyAdminToken: string;

  let student1Id: string;
  let student1Token: string;
  let student1Email: string;

  let student2Id: string;
  let student2Token: string;
  let student2Email: string;

  let ambassadorId: string;
  let ambassadorToken: string;
  let ambassadorEmail: string;

  const mockSentEmails: any[] = [];
  const mockTransport = {
    sendMail: jest.fn().mockImplementation(async (mailOptions) => {
      mockSentEmails.push(mailOptions);
      if (mailOptions.to === 'failing.student@nxtopp.org') {
        throw new Error('Simulated SMTP mailbox full error');
      }
      return { messageId: `msg-${Date.now()}-${Math.random()}` };
    })
  };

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

    // 2. Super Admin
    const superAdmin = await prisma.user.create({
      data: {
        name: 'Super Administrator',
        email: 'superadmin.announcements@nxtopp.org',
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        isSuperAdmin: true,
        status: UserStatus.ACTIVE,
        roleAssignments: { create: { roleId: superAdminRole.id } }
      }
    });
    superAdminId = superAdmin.id;
    const saSession = await prisma.authSession.create({
      data: {
        id: 'ann-sa-session-1',
        userId: superAdminId,
        refreshTokenHash: 'hash-sa',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    superAdminToken = signAccessToken({
      userId: superAdminId,
      email: superAdmin.email,
      role: UserRole.SUPER_ADMIN,
      sessionId: saSession.id
    });

    // 3. Admin with USERS_VIEW and USERS_EDIT permissions
    const commsAdmin = await prisma.user.create({
      data: {
        name: 'Comms Administrator',
        email: 'comms.admin@nxtopp.org',
        passwordHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE
      }
    });
    adminWithUsersEditId = commsAdmin.id;
    for (const perm of [AppPermission.USERS_VIEW, AppPermission.USERS_EDIT]) {
      await prisma.userPermissionGrant.create({
        data: {
          userId: adminWithUsersEditId,
          permissionId: perm,
          grantedById: superAdminId,
          reason: 'Communications and user management'
        }
      });
    }
    const commsSession = await prisma.authSession.create({
      data: {
        id: 'ann-comms-session-1',
        userId: adminWithUsersEditId,
        refreshTokenHash: 'hash-comms',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    adminWithUsersEditToken = signAccessToken({
      userId: adminWithUsersEditId,
      email: commsAdmin.email,
      role: UserRole.ADMIN,
      sessionId: commsSession.id
    });

    // 4. Viewer-only Admin (only USERS_VIEW, lacks USERS_EDIT)
    const viewerAdmin = await prisma.user.create({
      data: {
        name: 'Viewer Administrator',
        email: 'viewer.admin@nxtopp.org',
        passwordHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE
      }
    });
    viewerOnlyAdminId = viewerAdmin.id;
    await prisma.userPermissionGrant.create({
      data: {
        userId: viewerOnlyAdminId,
        permissionId: AppPermission.USERS_VIEW,
        grantedById: superAdminId,
        reason: 'Read-only users view'
      }
    });
    const viewerSession = await prisma.authSession.create({
      data: {
        id: 'ann-viewer-session-1',
        userId: viewerOnlyAdminId,
        refreshTokenHash: 'hash-viewer',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    viewerOnlyAdminToken = signAccessToken({
      userId: viewerOnlyAdminId,
      email: viewerAdmin.email,
      role: UserRole.ADMIN,
      sessionId: viewerSession.id
    });

    // 5. Students
    student1Email = 'alice.student@nxtopp.org';
    const s1 = await prisma.user.create({
      data: {
        name: 'Alice Student',
        email: student1Email,
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });
    student1Id = s1.id;
    const s1Session = await prisma.authSession.create({
      data: {
        id: 'ann-s1-session-1',
        userId: student1Id,
        refreshTokenHash: 'hash-s1',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    student1Token = signAccessToken({
      userId: student1Id,
      email: s1.email,
      role: UserRole.USER,
      sessionId: s1Session.id
    });

    student2Email = 'bob.student@nxtopp.org';
    const s2 = await prisma.user.create({
      data: {
        name: 'Bob Student',
        email: student2Email,
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });
    student2Id = s2.id;
    const s2Session = await prisma.authSession.create({
      data: {
        id: 'ann-s2-session-1',
        userId: student2Id,
        refreshTokenHash: 'hash-s2',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    student2Token = signAccessToken({
      userId: student2Id,
      email: s2.email,
      role: UserRole.USER,
      sessionId: s2Session.id
    });

    // 6. Ambassador
    ambassadorEmail = 'carol.ambassador@nxtopp.org';
    const amb = await prisma.user.create({
      data: {
        name: 'Carol Ambassador',
        email: ambassadorEmail,
        passwordHash,
        role: UserRole.AMBASSADOR,
        status: UserStatus.ACTIVE
      }
    });
    ambassadorId = amb.id;
    const ambSession = await prisma.authSession.create({
      data: {
        id: 'ann-amb-session-1',
        userId: ambassadorId,
        refreshTokenHash: 'hash-amb',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    ambassadorToken = signAccessToken({
      userId: ambassadorId,
      email: amb.email,
      role: UserRole.AMBASSADOR,
      sessionId: ambSession.id
    });
  });

  beforeEach(() => {
    mockSentEmails.length = 0;
    mockTransport.sendMail.mockImplementation(async (mailOptions: any) => {
      mockSentEmails.push(mailOptions);
      if (mailOptions.to === 'failing.student@nxtopp.org') {
        throw new Error('Simulated SMTP mailbox full error');
      }
      return { messageId: `msg-${Date.now()}-${Math.random()}` };
    });
    setEmailDeliveryTransportForTesting(null); // default to environment setting
  });

  describe('1. Authentication & RBAC Authorization Gates', () => {
    it('rejects unauthenticated requests to /api/v1/admin/announcements/preview with 401', async () => {
      const res = await request(app)
        .post('/api/v1/admin/announcements/preview')
        .send({
          title: 'Test Title',
          message: 'Test announcement message content for unauthorized check.',
          targetAudience: 'ALL'
        });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects regular students (USER role) from previewing or sending announcements with 403', async () => {
      const previewRes = await request(app)
        .post('/api/v1/admin/announcements/preview')
        .set('Authorization', `Bearer ${student1Token}`)
        .send({
          title: 'Student Attempting Announcement',
          message: 'This should be blocked by RBAC middleware.',
          targetAudience: 'ALL'
        });
      expect(previewRes.status).toBe(403);
      expect(previewRes.body.success).toBe(false);

      const sendRes = await request(app)
        .post('/api/v1/admin/announcements/send')
        .set('Authorization', `Bearer ${student1Token}`)
        .send({
          title: 'Student Attempting Announcement',
          message: 'This should be blocked by RBAC middleware.',
          targetAudience: 'ALL'
        });
      expect(sendRes.status).toBe(403);
      expect(sendRes.body.success).toBe(false);
    });

    it('allows viewer-only admin to read config status and history with USERS_VIEW', async () => {
      const configRes = await request(app)
        .get('/api/v1/admin/announcements/config')
        .set('Authorization', `Bearer ${viewerOnlyAdminToken}`);
      expect(configRes.status).toBe(200);
      expect(configRes.body.success).toBe(true);

      const historyRes = await request(app)
        .get('/api/v1/admin/announcements')
        .set('Authorization', `Bearer ${viewerOnlyAdminToken}`);
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.success).toBe(true);
    });

    it('blocks viewer-only admin from sending announcements without USERS_EDIT (403)', async () => {
      const res = await request(app)
        .post('/api/v1/admin/announcements/send')
        .set('Authorization', `Bearer ${viewerOnlyAdminToken}`)
        .send({
          title: 'Unauthorized Send Attempt',
          message: 'Viewer without USERS_EDIT permission cannot broadcast announcements.',
          targetAudience: 'ALL'
        });
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('allows authorized comms administrator with USERS_EDIT to preview announcements', async () => {
      const res = await request(app)
        .post('/api/v1/admin/announcements/preview')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          title: 'Global Hackathon Registrations Open',
          message: 'Registration is now live on NxtOpp for all universities.',
          targetAudience: 'STUDENTS'
        });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.recipientCount).toBeGreaterThanOrEqual(2);
      expect(res.body.data.emailPreview.subject).toBe('[NxtOpp Announcement] Global Hackathon Registrations Open');
    });
  });

  describe('2. Audience Resolution & Preview Accuracy', () => {
    it('correctly resolves recipient counts for STUDENTS audience', async () => {
      const res = await request(app)
        .post('/api/v1/admin/announcements/preview')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          title: 'Student Exclusive Announcement',
          message: 'This is intended exclusively for undergraduate and graduate students.',
          targetAudience: 'STUDENTS'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.targetAudience).toBe('STUDENTS');
      // Must include student 1 and student 2, but NOT ambassador or admin
      expect(res.body.data.recipientCount).toBe(2);
      const emails = res.body.data.sampleRecipients.map((r: any) => r.email);
      expect(emails).toContain(student1Email);
      expect(emails).toContain(student2Email);
      expect(emails).not.toContain(ambassadorEmail);
    });

    it('correctly resolves recipient counts for AMBASSADORS audience', async () => {
      const res = await request(app)
        .post('/api/v1/admin/announcements/preview')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          title: 'Campus Ambassador Briefing',
          message: 'Monthly strategy meeting for all active campus ambassadors.',
          targetAudience: 'AMBASSADORS'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.targetAudience).toBe('AMBASSADORS');
      expect(res.body.data.recipientCount).toBe(1);
      expect(res.body.data.sampleRecipients[0].email).toBe(ambassadorEmail);
    });

    it('renders branded HTML and plain text with escaped content', async () => {
      const res = await request(app)
        .post('/api/v1/admin/announcements/preview')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          title: 'Special Update & Alerts <script>alert(1)</script>',
          message: 'Testing HTML escaping: <b>bold</b> and special characters & quotes.',
          link: '/explore',
          targetAudience: 'ALL'
        });

      expect(res.status).toBe(200);
      const emailHtml = res.body.data.emailPreview.html;
      // Script tags must be escaped
      expect(emailHtml).not.toContain('<script>');
      expect(emailHtml).toContain('&lt;script&gt;');
      // Branding elements present
      expect(emailHtml).toContain('#0B1F44'); // Deep Navy
      expect(emailHtml).toContain('NxtOpp');
      expect(emailHtml).toContain('View Details &rarr;');
      expect(emailHtml).toContain('/explore');

      // Text version present
      expect(res.body.data.emailPreview.text).toContain('NxtOpp Platform Announcement');
      expect(res.body.data.emailPreview.text).toContain('/explore');
    });
  });

  describe('3. In-App Notifications Persistence & Recipient Isolation', () => {
    it('persists in-app notifications and guarantees strict recipient isolation', async () => {
      // 1. Send an announcement to STUDENTS only
      const sendRes = await request(app)
        .post('/api/v1/admin/announcements/send')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          title: 'Exclusive Student Fellowship Grant',
          message: 'Applications are now open for the 2026 Student Research Fellowship.',
          link: '/discoveries/fellowship-1',
          targetAudience: 'STUDENTS',
          sendInApp: true,
          sendEmail: false
        });

      expect(sendRes.status).toBe(201);
      expect(sendRes.body.success).toBe(true);
      expect(sendRes.body.data.inApp.count).toBe(2);

      // 2. Student 1 queries their notifications: sees the announcement
      const s1Notifications = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student1Token}`);

      expect(s1Notifications.status).toBe(200);
      expect(s1Notifications.body.data.length).toBeGreaterThanOrEqual(1);
      const s1Notif = s1Notifications.body.data.find(
        (n: any) => n.title === 'Exclusive Student Fellowship Grant'
      );
      expect(s1Notif).toBeDefined();
      expect(s1Notif.userId).toBe(student1Id);
      expect(s1Notif.type).toBe(NotificationType.SYSTEM_ANNOUNCEMENT);

      // 3. Student 2 queries their notifications: sees their own row with their own userId
      const s2Notifications = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${student2Token}`);

      expect(s2Notifications.status).toBe(200);
      const s2Notif = s2Notifications.body.data.find(
        (n: any) => n.title === 'Exclusive Student Fellowship Grant'
      );
      expect(s2Notif).toBeDefined();
      expect(s2Notif.userId).toBe(student2Id);
      expect(s2Notif.id).not.toBe(s1Notif.id); // distinct row IDs

      // 4. Ambassador queries their notifications: strictly isolated, received ZERO notifications
      const ambNotifications = await request(app)
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${ambassadorToken}`);

      expect(ambNotifications.status).toBe(200);
      const ambNotif = ambNotifications.body.data.find(
        (n: any) => n.title === 'Exclusive Student Fellowship Grant'
      );
      expect(ambNotif).toBeUndefined();

      // 5. Mark as read works for Student 1
      const markReadRes = await request(app)
        .patch(`/api/v1/notifications/${s1Notif.id}/read`)
        .set('Authorization', `Bearer ${student1Token}`);
      expect(markReadRes.status).toBe(200);

      // Verify readAt set
      const updatedDb = await prisma.notification.findUnique({ where: { id: s1Notif.id } });
      expect(updatedDb!.readAt).not.toBeNull();
    });
  });

  describe('4. Real/Mock SMTP Email Delivery & Branding', () => {
    it('dispatches branded HTML emails through mock SMTP transport', async () => {
      setEmailDeliveryTransportForTesting(mockTransport);

      const sendRes = await request(app)
        .post('/api/v1/admin/announcements/send')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          title: 'Spring Innovation Challenge 2026',
          message: 'Join over 5,000 developers competing in the spring challenge with $25k in grants.',
          link: 'https://nxtopp.org/challenge-2026',
          targetAudience: 'STUDENTS',
          sendInApp: true,
          sendEmail: true
        });

      expect(sendRes.status).toBe(201);
      expect(sendRes.body.success).toBe(true);

      const data = sendRes.body.data;
      expect(data.inApp.count).toBe(2);
      expect(data.email.status).toBe('DELIVERED');
      expect(data.email.deliveredCount).toBe(2);
      expect(data.email.failedCount).toBe(0);

      // Verify mock transport received calls
      expect(mockSentEmails.length).toBe(2);
      const recipientEmails = mockSentEmails.map((m) => m.to);
      expect(recipientEmails).toContain(student1Email);
      expect(recipientEmails).toContain(student2Email);

      // Inspect email payload
      const firstEmail = mockSentEmails[0];
      expect(firstEmail.subject).toBe('[NxtOpp Announcement] Spring Innovation Challenge 2026');
      expect(firstEmail.html).toContain('#0B1F44');
      expect(firstEmail.html).toContain('https://nxtopp.org/challenge-2026');
      expect(firstEmail.text).toContain('Spring Innovation Challenge 2026');
    });
  });

  describe('5. Missing Configuration & Honest Outcome Reporting', () => {
    it('reports delivery as DISABLED without simulating success when SMTP is unconfigured', async () => {
      // In test environment, EMAIL_DELIVERY_ENABLED is false and no mock transport is injected
      setEmailDeliveryTransportForTesting(null);

      const sendRes = await request(app)
        .post('/api/v1/admin/announcements/send')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send({
          title: 'Unconfigured Email Test Announcement',
          message: 'In-app notification should persist even when SMTP delivery is unconfigured.',
          targetAudience: 'AMBASSADORS',
          sendInApp: true,
          sendEmail: true
        });

      expect(sendRes.status).toBe(201);
      expect(sendRes.body.success).toBe(true);

      const data = sendRes.body.data;
      // In-app notifications MUST succeed
      expect(data.inApp.persisted).toBe(true);
      expect(data.inApp.count).toBe(1);

      // Email outcome MUST report honest DISABLED status
      expect(data.email.status).toBe('DISABLED');
      expect(data.email.deliveredCount).toBe(0);
      expect(data.email.failedCount).toBe(1);
      expect(data.email.message).toContain('not configured or disabled');

      // Database verification: Notification exists in DB
      const notif = await prisma.notification.findFirst({
        where: { userId: ambassadorId, title: 'Unconfigured Email Test Announcement' }
      });
      expect(notif).not.toBeNull();
    });
  });

  describe('6. Partial Delivery & Error Handling (Provider Failures)', () => {
    it('isolates recipient provider failures and reports PARTIAL delivery without failing in-app persistence', async () => {
      setEmailDeliveryTransportForTesting(mockTransport);

      // Create a student whose email triggers our mock error
      const failingStudent = await prisma.user.create({
        data: {
          name: 'Failing Student',
          email: 'failing.student@nxtopp.org',
          passwordHash: 'hash',
          role: UserRole.USER,
          status: UserStatus.ACTIVE
        }
      });

      try {
        const sendRes = await request(app)
          .post('/api/v1/admin/announcements/send')
          .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
          .send({
            title: 'Partial Delivery Test Announcement',
            message: 'Testing partial failure when one student email address encounters an error.',
            targetAudience: 'STUDENTS',
            sendInApp: true,
            sendEmail: true
          });

        expect(sendRes.status).toBe(201);
        const data = sendRes.body.data;

        // In-app was created for all 3 students
        expect(data.inApp.count).toBe(3);

        // Email delivery reports PARTIAL
        expect(data.email.status).toBe('PARTIAL');
        expect(data.email.deliveredCount).toBe(2);
        expect(data.email.failedCount).toBe(1);
        expect(data.email.errors.length).toBe(1);
        expect(data.email.errors[0].recipient).toBe('failing.student@nxtopp.org');
        expect(data.email.errors[0].error).toContain('Simulated SMTP mailbox full error');
      } finally {
        await prisma.notification.deleteMany({ where: { userId: failingStudent.id } });
        await prisma.user.delete({ where: { id: failingStudent.id } });
      }
    });
  });

  describe('7. Idempotency & Duplicate Submission Prevention', () => {
    it('prevents duplicate sends and returns identical result when repeated with same idempotencyKey', async () => {
      setEmailDeliveryTransportForTesting(mockTransport);
      const testKey = 'unique-idempotency-key-2026-test';

      const payload = {
        title: 'Important Security Policy Update',
        message: 'All students are reminded to verify their two-factor authentication recovery codes.',
        targetAudience: 'AMBASSADORS',
        sendInApp: true,
        sendEmail: true,
        idempotencyKey: testKey
      };

      // First call
      const firstRes = await request(app)
        .post('/api/v1/admin/announcements/send')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send(payload);

      expect(firstRes.status).toBe(201);
      const firstData = firstRes.body.data;
      expect(mockSentEmails.length).toBe(1);

      const notifCountBefore = await prisma.notification.count({
        where: { title: 'Important Security Policy Update' }
      });
      expect(notifCountBefore).toBe(1);

      // Second call with same idempotencyKey
      const secondRes = await request(app)
        .post('/api/v1/admin/announcements/send')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`)
        .send(payload);

      expect(secondRes.status).toBe(201);
      expect(secondRes.body.data.announcementId).toBe(firstData.announcementId);

      // Verify no second email was sent
      expect(mockSentEmails.length).toBe(1);

      // Verify no duplicate in-app notification was inserted
      const notifCountAfter = await prisma.notification.count({
        where: { title: 'Important Security Policy Update' }
      });
      expect(notifCountAfter).toBe(1);
    });
  });

  describe('8. Audit Trail & Announcements History', () => {
    it('retrieves paginated announcements history and details', async () => {
      const historyRes = await request(app)
        .get('/api/v1/admin/announcements?page=1&limit=10')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.success).toBe(true);
      expect(Array.isArray(historyRes.body.data)).toBe(true);
      expect(historyRes.body.data.length).toBeGreaterThanOrEqual(1);

      const firstItem = historyRes.body.data[0];
      expect(firstItem.announcementId).toBeDefined();
      expect(firstItem.title).toBeDefined();
      expect(firstItem.targetAudience).toBeDefined();

      // Retrieve detail
      const detailRes = await request(app)
        .get(`/api/v1/admin/announcements/${firstItem.announcementId}`)
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`);

      expect(detailRes.status).toBe(200);
      expect(detailRes.body.success).toBe(true);
      expect(detailRes.body.data.announcementId).toBe(firstItem.announcementId);
      expect(detailRes.body.data.inApp).toBeDefined();
      expect(detailRes.body.data.email).toBeDefined();
    });

    it('returns 404 for unknown announcement ID', async () => {
      const res = await request(app)
        .get('/api/v1/admin/announcements/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${adminWithUsersEditToken}`);
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});
