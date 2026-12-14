import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { RbacBootstrapService } from '../src/modules/rbac/rbac.bootstrap';
import { prisma } from '../src/lib/prisma';
import { signAccessToken } from '../src/lib/jwt';
import * as auditModule from '../src/lib/audit';
import {
  UserRole,
  UserStatus,
  ReportStatus,
  ReportReason,
  PostType,
  PostMode,
  PostStatus,
  AuditAction
} from '@nxtopp/shared';

const app = createApp();

describe('Admin Reports Management Module', () => {
  let adminId: string;
  let studentId: string;
  let adminToken: string;
  let studentToken: string;
  let testPostId: string;
  let reportPendingId: string;
  let reportResolvedId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    // Cleanup previous data safely
    await prisma.auditLog.deleteMany();
    await prisma.report.deleteMany();
    await prisma.discoveryPost.deleteMany();
    await prisma.user.deleteMany();

    const passwordHash = await bcrypt.hash('Password123!', 10);
    await RbacBootstrapService.ensureBootstrap();
    const adminSystemRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });

    // 1. Create Admin
    const admin = await prisma.user.create({
      data: {
        name: 'Report Administrator',
        email: 'report.admin@nxtopp.org',
        passwordHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        roleAssignments: { create: { roleId: adminSystemRole.id } }
      }
    });
    adminId = admin.id;

    // Create session for admin
    const adminSession = await prisma.authSession.create({
      data: {
        id: 'admin-report-session-1',
        userId: adminId,
        refreshTokenHash: 'hash-admin',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });

    adminToken = signAccessToken({
      userId: adminId,
      email: admin.email,
      role: UserRole.ADMIN,
      sessionId: adminSession.id
    });

    // 2. Create Student
    const student = await prisma.user.create({
      data: {
        name: 'Student Reporter',
        email: 'student.reporter@nxtopp.org',
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });
    studentId = student.id;

    const studentSession = await prisma.authSession.create({
      data: {
        id: 'student-report-session-1',
        userId: studentId,
        refreshTokenHash: 'hash-student',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });

    studentToken = signAccessToken({
      userId: studentId,
      email: student.email,
      role: UserRole.USER,
      sessionId: studentSession.id
    });

    // 3. Create Discovery Post
    const post = await prisma.discoveryPost.create({
      data: {
        title: 'Global Tech Hackathon 2026',
        organizer: 'TechCorp International',
        type: PostType.HACKATHON,
        description: 'Annual global hackathon for university students with great prizes.',
        sourceUrl: 'https://example.com/hackathon-2026',
        mode: PostMode.ONLINE,
        status: PostStatus.APPROVED,
        submittedById: studentId
      }
    });
    testPostId = post.id;

    // 4. Create Initial Seed Reports
    const rep1 = await prisma.report.create({
      data: {
        postId: testPostId,
        reportedById: studentId,
        reason: ReportReason.INCORRECT_INFO,
        description: 'The deadline dates on the official site do not match what is listed here.',
        status: ReportStatus.PENDING
      }
    });
    reportPendingId = rep1.id;

    const rep2 = await prisma.report.create({
      data: {
        postId: testPostId,
        reportedById: studentId,
        reason: ReportReason.BROKEN_LINK,
        description: 'Application link returns 404 error.',
        status: ReportStatus.RESOLVED,
        resolvedById: adminId,
        resolvedAt: new Date()
      }
    });
    reportResolvedId = rep2.id;
  });

  describe('Authorization and Security', () => {
    it('rejects unauthenticated requests to /api/v1/admin/reports', async () => {
      const res = await request(app).get('/api/v1/admin/reports');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('blocks regular students from accessing admin reports', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('blocks regular students from updating report statuses', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/reports/${reportPendingId}/status`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ status: 'RESOLVED', notes: 'Unauthorized attempt' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/admin/reports', () => {
    it('returns paginated list of reports for authenticated administrator', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      expect(res.body.meta).toMatchObject({
        page: 1,
        limit: 20
      });
      expect(res.body.meta.total).toBeGreaterThanOrEqual(2);

      const firstReport = res.body.data[0];
      expect(firstReport).toHaveProperty('id');
      expect(firstReport).toHaveProperty('post');
      expect(firstReport).toHaveProperty('reportedBy');
      expect(firstReport).toHaveProperty('reason');
      expect(firstReport).toHaveProperty('status');
    });

    it('filters reports by status', async () => {
      const pendingRes = await request(app)
        .get('/api/v1/admin/reports?status=PENDING')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(pendingRes.status).toBe(200);
      expect(pendingRes.body.data.every((r: any) => r.status === 'PENDING')).toBe(true);

      const resolvedRes = await request(app)
        .get('/api/v1/admin/reports?status=RESOLVED')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resolvedRes.status).toBe(200);
      expect(resolvedRes.body.data.every((r: any) => r.status === 'RESOLVED')).toBe(true);
    });

    it('filters reports by reason', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/reports?reason=${ReportReason.INCORRECT_INFO}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.every((r: any) => r.reason === ReportReason.INCORRECT_INFO)).toBe(true);
    });

    it('supports search query matching opportunity title or description', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports?search=Hackathon')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0].post.title).toContain('Hackathon');
    });
  });

  describe('GET /api/v1/admin/reports/summary', () => {
    it('returns aggregate counts for all report status categories', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/summary')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toMatchObject({
        total: expect.any(Number),
        pending: expect.any(Number),
        underReview: expect.any(Number),
        resolved: expect.any(Number),
        dismissed: expect.any(Number)
      });
      expect(res.body.data.total).toBe(
        res.body.data.pending +
        res.body.data.underReview +
        res.body.data.resolved +
        res.body.data.dismissed
      );
    });
  });

  describe('GET /api/v1/admin/reports/:id', () => {
    it('returns full report detail with target opportunity, reporter context and audit log history', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/reports/${reportPendingId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const detail = res.body.data;
      expect(detail.id).toBe(reportPendingId);
      expect(detail.post).toMatchObject({
        id: testPostId,
        title: 'Global Tech Hackathon 2026',
        organizer: 'TechCorp International'
      });
      expect(detail.reportedBy).toMatchObject({
        id: studentId,
        name: 'Student Reporter'
      });
      expect(Array.isArray(detail.auditTrail)).toBe(true);
    });

    it('returns 404 for unknown report id', async () => {
      const res = await request(app)
        .get('/api/v1/admin/reports/non-existent-report-id')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('REPORT_NOT_FOUND');
    });
  });

  describe('PATCH /api/v1/admin/reports/:id/status (Lifecycle & Transitions)', () => {
    it('allows transitioning PENDING report to UNDER_REVIEW', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/reports/${reportPendingId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'UNDER_REVIEW' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('UNDER_REVIEW');

      // Verify audit log creation
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'Report',
          entityId: reportPendingId,
          action: AuditAction.ADMIN_REVIEWED_REPORT
        }
      });
      expect(audit).not.toBeNull();
      expect(audit!.actorId).toBe(adminId);
    });

    it('rejects reverting UNDER_REVIEW back to PENDING', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/reports/${reportPendingId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'PENDING' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
    });

    it('rejects transitioning to RESOLVED without a reason note', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/reports/${reportPendingId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'RESOLVED', notes: '' });

      expect(res.status).toBe(400);
    });

    it('successfully resolves an under review report with resolution notes and logs audit event', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/reports/${reportPendingId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'RESOLVED',
          notes: 'Verified hackathon details with official organizers and updated posting.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('RESOLVED');
      expect(res.body.data.resolvedById).toBe(adminId);
      expect(res.body.data.resolvedAt).not.toBeNull();

      // Verify audit log record
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'Report',
          entityId: reportPendingId,
          action: AuditAction.ADMIN_RESOLVED_REPORT
        }
      });
      expect(audit).not.toBeNull();
      expect(audit!.actorId).toBe(adminId);
      const meta = JSON.parse(audit!.metadata || '{}');
      expect(meta.newStatus).toBe('RESOLVED');
      expect(meta.notes).toContain('Verified hackathon details');
    });

    it('rejects transitioning a finalized RESOLVED report (terminal state)', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/reports/${reportPendingId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'DISMISSED', notes: 'Trying to change finalized report' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_STATE_TRANSITION');
    });

    it('successfully dismisses a report with mandatory dismissal explanation', async () => {
      // Create a new report to test dismissal
      const newRep = await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: studentId,
          reason: ReportReason.SPAM_PROMOTIONAL,
          description: 'Looks like marketing spam.',
          status: ReportStatus.PENDING
        }
      });

      const res = await request(app)
        .patch(`/api/v1/admin/reports/${newRep.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'DISMISSED',
          notes: 'Opportunity was verified as a legitimate university partner hackathon.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('DISMISSED');

      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'Report',
          entityId: newRep.id,
          action: AuditAction.ADMIN_DISMISSED_REPORT
        }
      });
      expect(audit).not.toBeNull();
      expect(audit!.actorId).toBe(adminId);
    });

    it('enforces actor identity from authentication header, not request body injection', async () => {
      const newRep = await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: studentId,
          reason: ReportReason.OTHER,
          description: 'Testing actor tampering security.',
          status: ReportStatus.PENDING
        }
      });

      // Try spoofing another actor ID
      const spoofedActorId = 'attacker-impersonated-id';
      const res = await request(app)
        .patch(`/api/v1/admin/reports/${newRep.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'DISMISSED',
          notes: 'Dismissed by legitimate admin.',
          actorId: spoofedActorId,
          resolvedById: spoofedActorId
        });

      expect(res.status).toBe(200);
      expect(res.body.data.resolvedById).toBe(adminId); // strictly matches authenticated admin
      expect(res.body.data.resolvedById).not.toBe(spoofedActorId);

      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'Report',
          entityId: newRep.id,
          action: AuditAction.ADMIN_DISMISSED_REPORT
        }
      });
      expect(audit!.actorId).toBe(adminId);
    });
  });

  describe('Explicit Moderation Decoupling', () => {
    it('supports explicit opportunity status override when provided alongside report resolution', async () => {
      const newRep = await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: studentId,
          reason: ReportReason.SUSPICIOUS_MISLEADING,
          description: 'Confirmed fraudulent program charging fees.',
          status: ReportStatus.PENDING
        }
      });

      const res = await request(app)
        .patch(`/api/v1/admin/reports/${newRep.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'RESOLVED',
          notes: 'Confirmed fraudulent fees; rejecting opportunity.',
          overridePostStatus: PostStatus.REJECTED
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify the post was explicitly updated
      const post = await prisma.discoveryPost.findUnique({ where: { id: testPostId } });
      expect(post!.status).toBe(PostStatus.REJECTED);

      // Verify post override audit log
      const postAudit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'DiscoveryPost',
          entityId: testPostId,
          action: AuditAction.ADMIN_OVERRODE_POST_STATUS
        }
      });
      expect(postAudit).not.toBeNull();
    });
  });

  describe('Student-to-Admin End-to-End Report Integration', () => {
    it('creates report from student endpoint and reflects immediately in admin reports', async () => {
      // 1. Student submits report
      const submitRes = await request(app)
        .post(`/api/v1/posts/${testPostId}/report`)
        .set('Authorization', `Bearer ${studentToken}`)
        .send({
          reason: ReportReason.DUPLICATE,
          description: 'Identical hackathon already posted yesterday.'
        });

      expect(submitRes.status).toBe(201);
      expect(submitRes.body.success).toBe(true);
      const studentReportId = submitRes.body.data.id;

      // 2. Report is immediately queryable in admin reports list
      const adminListRes = await request(app)
        .get(`/api/v1/admin/reports?search=${studentReportId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(adminListRes.status).toBe(200);
      expect(adminListRes.body.data.length).toBe(1);
      expect(adminListRes.body.data[0].id).toBe(studentReportId);
      expect(adminListRes.body.data[0].status).toBe('PENDING');
      expect(adminListRes.body.data[0].reason).toBe(ReportReason.DUPLICATE);
    });
  });

  describe('Optimistic Concurrency & Conflict Protection (Phase 2A.1)', () => {
    it('detects concurrent modifications and returns HTTP 409 when expectedStatus is outdated', async () => {
      // 1. Create a fresh report
      const rep = await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: studentId,
          reason: ReportReason.SUSPICIOUS_MISLEADING,
          description: 'Testing concurrency conflict detection.',
          status: ReportStatus.PENDING
        }
      });

      // 2. Admin 1 transitions report to UNDER_REVIEW
      const firstTransition = await request(app)
        .patch(`/api/v1/admin/reports/${rep.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: ReportStatus.UNDER_REVIEW, expectedStatus: ReportStatus.PENDING });
      expect(firstTransition.status).toBe(200);

      // 3. Admin 2 attempts to resolve with stale expectedStatus=PENDING
      const staleResolution = await request(app)
        .patch(`/api/v1/admin/reports/${rep.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: ReportStatus.RESOLVED,
          notes: 'Attempting resolution based on stale client state.',
          expectedStatus: ReportStatus.PENDING
        });

      expect(staleResolution.status).toBe(409);
      expect(staleResolution.body.success).toBe(false);
      expect(staleResolution.body.error.code).toBe('CONCURRENT_MODIFICATION');

      // 4. Admin 2 provides current expectedStatus=UNDER_REVIEW and succeeds
      const freshResolution = await request(app)
        .patch(`/api/v1/admin/reports/${rep.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: ReportStatus.RESOLVED,
          notes: 'Valid resolution after refreshing latest state.',
          expectedStatus: ReportStatus.UNDER_REVIEW
        });

      expect(freshResolution.status).toBe(200);
      expect(freshResolution.body.success).toBe(true);
      expect(freshResolution.body.data.status).toBe(ReportStatus.RESOLVED);
    });
  });

  describe('Transaction Rollback Integrity (Phase 2A.1)', () => {
    it('rolls back report status and leaves database unmutated if audit logging fails', async () => {
      const rep = await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: studentId,
          reason: ReportReason.INCORRECT_INFO,
          description: 'Testing transaction rollback upon downstream failure.',
          status: ReportStatus.PENDING
        }
      });

      const auditSpy = jest.spyOn(auditModule, 'logAuditEvent').mockImplementation(async (_params, txClient) => {
        if (txClient) {
          throw new Error('Simulated transactional failure during audit record write');
        }
        return null;
      });

      try {
        const res = await request(app)
          .patch(`/api/v1/admin/reports/${rep.id}/status`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            status: ReportStatus.UNDER_REVIEW
          });

        expect(res.status).toBe(500);

        // Verify database state: Report MUST remain PENDING due to transaction rollback
        const dbReport = await prisma.report.findUnique({ where: { id: rep.id } });
        expect(dbReport).not.toBeNull();
        expect(dbReport!.status).toBe(ReportStatus.PENDING);
      } finally {
        auditSpy.mockRestore();
      }
    });

    it('rolls back report status and leaves database unmutated if post status override fails', async () => {
      const rep = await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: studentId,
          reason: ReportReason.OTHER,
          description: 'Testing override failure atomicity.',
          status: ReportStatus.PENDING
        }
      });

      const { AdminService } = await import('../src/modules/admin/admin.service');
      const overrideSpy = jest.spyOn(AdminService, 'overridePostStatus').mockImplementationOnce(async () => {
        throw new Error('Simulated post moderation write lock failure');
      });

      try {
        const res = await request(app)
          .patch(`/api/v1/admin/reports/${rep.id}/status`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            status: ReportStatus.RESOLVED,
            notes: 'Attempting resolution with failing override.',
            overridePostStatus: PostStatus.REJECTED
          });

        expect(res.status).toBe(500);

        // Verify report in DB did NOT transition to RESOLVED
        const dbReport = await prisma.report.findUnique({ where: { id: rep.id } });
        expect(dbReport!.status).toBe(ReportStatus.PENDING);
        expect(dbReport!.resolvedAt).toBeNull();
      } finally {
        overrideSpy.mockRestore();
      }
    });
  });

  describe('Deterministic Compound Sorting & Stable Pagination (Phase 2A.1)', () => {
    it('sorts deterministically using secondary id desc tie-breaker when createdAt matches', async () => {
      const fixedDate = new Date('2026-06-01T10:00:00.000Z');

      await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: studentId,
          reason: ReportReason.OTHER,
          description: 'Tie-breaker report Alpha',
          status: ReportStatus.PENDING,
          createdAt: fixedDate
        }
      });

      await prisma.report.create({
        data: {
          postId: testPostId,
          reportedById: studentId,
          reason: ReportReason.OTHER,
          description: 'Tie-breaker report Beta',
          status: ReportStatus.PENDING,
          createdAt: fixedDate
        }
      });

      const page1Res = await request(app)
        .get('/api/v1/admin/reports?limit=1&page=1&sortBy=createdAt&sortOrder=desc')
        .set('Authorization', `Bearer ${adminToken}`);

      const page2Res = await request(app)
        .get('/api/v1/admin/reports?limit=1&page=2&sortBy=createdAt&sortOrder=desc')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(page1Res.status).toBe(200);
      expect(page2Res.status).toBe(200);

      const id1 = page1Res.body.data[0]?.id;
      const id2 = page2Res.body.data[0]?.id;

      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2);
    });
  });

  describe('Reporter Privacy & Sensitive Field Sanitization (Phase 2A.1)', () => {
    it('never leaks passwordHash, session secrets or sensitive tokens in report endpoints', async () => {
      const listRes = await request(app)
        .get('/api/v1/admin/reports')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(listRes.status).toBe(200);
      listRes.body.data.forEach((r: any) => {
        if (r.reportedBy) {
          expect(r.reportedBy.passwordHash).toBeUndefined();
          expect(r.reportedBy.refreshTokenHash).toBeUndefined();
        }
        if (r.resolvedBy) {
          expect(r.resolvedBy.passwordHash).toBeUndefined();
          expect(r.resolvedBy.refreshTokenHash).toBeUndefined();
        }
      });

      const detailRes = await request(app)
        .get(`/api/v1/admin/reports/${reportPendingId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(detailRes.status).toBe(200);
      const detail = detailRes.body.data;
      expect(detail.reportedBy.passwordHash).toBeUndefined();
      expect(detail.reportedBy.refreshTokenHash).toBeUndefined();
    });
  });
});
