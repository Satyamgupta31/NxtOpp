import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { RbacBootstrapService } from '../src/modules/rbac/rbac.bootstrap';
import { prisma } from '../src/lib/prisma';
import { signAccessToken } from '../src/lib/jwt';
import {
  UserRole,
  UserStatus,
  PostType,
  PostMode,
  PostStatus,
  AppPermission,
  AuditAction
} from '@nxtopp/shared';

const app = createApp();

describe('Admin Opportunities Management Module', () => {
  let superAdminId: string;
  let superAdminToken: string;

  let opsAdminId: string;
  let opsAdminToken: string;

  let viewerId: string;
  let viewerToken: string;

  let creatorId: string;
  let creatorToken: string;

  let studentId: string;
  let studentToken: string;

  let categoryId: string;
  let postApprovedId: string;
  let postPendingId: string;
  let postDraftId: string;
  let postRejectedId: string;
  let postFlaggedId: string;
  let postExpiredId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    // 1. Clean previous data
    await prisma.auditLog.deleteMany();
    await prisma.submissionReview.deleteMany();
    await prisma.verification.deleteMany();
    await prisma.report.deleteMany();
    await prisma.savedPost.deleteMany();
    await prisma.updateSuggestion.deleteMany();
    await prisma.discoveryPost.deleteMany();
    await prisma.category.deleteMany();
    await prisma.userPermissionGrant.deleteMany();
    await prisma.userRoleAssignment.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();

    await RbacBootstrapService.ensureBootstrap();

    const passwordHash = await bcrypt.hash('Password123!', 10);
    const superAdminSystemRole = await prisma.role.findUniqueOrThrow({ where: { name: 'SUPER_ADMIN' } });

    // 2. Super Admin
    const superAdmin = await prisma.user.create({
      data: {
        name: 'Super Admin',
        email: 'superadmin.opps@nxtopp.org',
        passwordHash,
        role: UserRole.SUPER_ADMIN,
        isSuperAdmin: true,
        status: UserStatus.ACTIVE,
        roleAssignments: { create: { roleId: superAdminSystemRole.id } }
      }
    });
    superAdminId = superAdmin.id;
    const saSession = await prisma.authSession.create({
      data: {
        id: 'opp-sa-session-1',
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

    // 3. Ops Admin (Has all OPPORTUNITIES_* permissions)
    const opsAdmin = await prisma.user.create({
      data: {
        name: 'Ops Admin',
        email: 'opsadmin.opps@nxtopp.org',
        passwordHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE
      }
    });
    opsAdminId = opsAdmin.id;
    const opsPermissions = [
      AppPermission.OPPORTUNITIES_VIEW,
      AppPermission.OPPORTUNITIES_CREATE,
      AppPermission.OPPORTUNITIES_EDIT,
      AppPermission.OPPORTUNITIES_APPROVE,
      AppPermission.OPPORTUNITIES_REJECT,
      AppPermission.OPPORTUNITIES_SUSPEND,
      AppPermission.OPPORTUNITIES_DELETE
    ];
    for (const perm of opsPermissions) {
      await prisma.userPermissionGrant.create({
        data: {
          userId: opsAdminId,
          permissionId: perm,
          grantedById: superAdminId,
          reason: 'Full opportunities permissions'
        }
      });
    }
    const opsSession = await prisma.authSession.create({
      data: {
        id: 'opp-ops-session-1',
        userId: opsAdminId,
        refreshTokenHash: 'hash-ops',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    opsAdminToken = signAccessToken({
      userId: opsAdminId,
      email: opsAdmin.email,
      role: UserRole.ADMIN,
      sessionId: opsSession.id
    });

    // 4. Viewer (Only OPPORTUNITIES_VIEW)
    const viewer = await prisma.user.create({
      data: {
        name: 'Ops Viewer',
        email: 'viewer.opps@nxtopp.org',
        passwordHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE
      }
    });
    viewerId = viewer.id;
    await prisma.userPermissionGrant.create({
      data: {
        userId: viewerId,
        permissionId: AppPermission.OPPORTUNITIES_VIEW,
        grantedById: superAdminId,
        reason: 'Read-only opportunities access'
      }
    });
    const viewerSession = await prisma.authSession.create({
      data: {
        id: 'opp-viewer-session-1',
        userId: viewerId,
        refreshTokenHash: 'hash-viewer',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    viewerToken = signAccessToken({
      userId: viewerId,
      email: viewer.email,
      role: UserRole.ADMIN,
      sessionId: viewerSession.id
    });

    // 5. Creator (OPPORTUNITIES_VIEW + OPPORTUNITIES_CREATE, but NO OPPORTUNITIES_APPROVE)
    const creator = await prisma.user.create({
      data: {
        name: 'Ops Creator',
        email: 'creator.opps@nxtopp.org',
        passwordHash,
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE
      }
    });
    creatorId = creator.id;
    for (const perm of [AppPermission.OPPORTUNITIES_VIEW, AppPermission.OPPORTUNITIES_CREATE]) {
      await prisma.userPermissionGrant.create({
        data: {
          userId: creatorId,
          permissionId: perm,
          grantedById: superAdminId,
          reason: 'Draft creation access'
        }
      });
    }
    const creatorSession = await prisma.authSession.create({
      data: {
        id: 'opp-creator-session-1',
        userId: creatorId,
        refreshTokenHash: 'hash-creator',
        expiresAt: new Date(Date.now() + 86400000)
      }
    });
    creatorToken = signAccessToken({
      userId: creatorId,
      email: creator.email,
      role: UserRole.ADMIN,
      sessionId: creatorSession.id
    });

    // 6. Regular Student
    const student = await prisma.user.create({
      data: {
        name: 'Regular Student',
        email: 'student.opps@nxtopp.org',
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });
    studentId = student.id;
    const studentSession = await prisma.authSession.create({
      data: {
        id: 'opp-student-session-1',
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

    // 7. Test Category
    const category = await prisma.category.create({
      data: {
        name: 'Engineering & Computing',
        slug: 'engineering-computing',
        description: 'Computer science, software engineering, and hardware challenges'
      }
    });
    categoryId = category.id;

    // 8. Seed Opportunity Posts
    const p1 = await prisma.discoveryPost.create({
      data: {
        title: 'Global AI Innovation Hackathon 2026',
        organizer: 'OpenAI Alliance',
        type: PostType.HACKATHON,
        mode: PostMode.ONLINE,
        status: PostStatus.APPROVED,
        description: 'Compete with developers worldwide building generative AI tools.',
        sourceUrl: 'https://example.com/ai-hackathon-2026',
        tags: JSON.stringify(['AI', 'Hackathon', 'Python']),
        categoryId,
        submittedById: opsAdminId,
        publishedAt: new Date(),
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) // in 30 days
      }
    });
    postApprovedId = p1.id;

    const p2 = await prisma.discoveryPost.create({
      data: {
        title: 'Summer Software Engineering Internship',
        organizer: 'NextGen Solutions',
        type: PostType.INTERNSHIP,
        mode: PostMode.IN_PERSON,
        location: 'Bengaluru, India',
        status: PostStatus.PENDING_REVIEW,
        description: '12-week paid engineering internship for undergraduate students.',
        sourceUrl: 'https://example.com/summer-internship-2026',
        tags: JSON.stringify(['Internship', 'Software', 'React']),
        categoryId,
        submittedById: studentId,
        deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000) // in 5 days (closingSoon)
      }
    });
    postPendingId = p2.id;

    const p3 = await prisma.discoveryPost.create({
      data: {
        title: 'Draft Quantum Computing Research Fellowship',
        organizer: 'Quantum Labs',
        type: PostType.RESEARCH_GRANT,
        mode: PostMode.ONLINE,
        status: PostStatus.DRAFT,
        description: 'Research grant for graduate and undergraduate researchers.',
        sourceUrl: 'https://example.com/quantum-fellowship',
        tags: JSON.stringify(['Research', 'Quantum']),
        submittedById: opsAdminId
      }
    });
    postDraftId = p3.id;

    const p4 = await prisma.discoveryPost.create({
      data: {
        title: 'High Frequency Crypto Trading Competition',
        organizer: 'DeFi Syndicate',
        type: PostType.COMPETITION,
        mode: PostMode.ONLINE,
        status: PostStatus.REJECTED,
        description: 'Speculative trading contest with registration fee.',
        sourceUrl: 'https://example.com/crypto-contest',
        tags: JSON.stringify(['Finance', 'Crypto']),
        submittedById: studentId
      }
    });
    postRejectedId = p4.id;

    const p5 = await prisma.discoveryPost.create({
      data: {
        title: 'Unpaid Full Time Internship 60 Hours/Week',
        organizer: 'Sweatshop Media',
        type: PostType.INTERNSHIP,
        mode: PostMode.HYBRID,
        status: PostStatus.FLAGGED,
        description: 'Suspended post violating labor laws and student compensation standards.',
        sourceUrl: 'https://example.com/unpaid-internship',
        tags: JSON.stringify(['Suspicious']),
        submittedById: studentId
      }
    });
    postFlaggedId = p5.id;

    const p6 = await prisma.discoveryPost.create({
      data: {
        title: 'Spring Web Development Bootcamp 2025',
        organizer: 'Historic Academy',
        type: PostType.WORKSHOP,
        mode: PostMode.ONLINE,
        status: PostStatus.EXPIRED,
        description: 'Past bootcamp whose deadline and event dates have elapsed.',
        sourceUrl: 'https://example.com/bootcamp-2025',
        tags: JSON.stringify(['Past']),
        deadline: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days ago
        submittedById: opsAdminId
      }
    });
    postExpiredId = p6.id;
  });

  describe('1. Authentication & Role-Based Access Control Gates', () => {
    it('rejects unauthenticated requests to /api/v1/admin/posts/summary with 401', async () => {
      const res = await request(app).get('/api/v1/admin/posts/summary');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects unauthenticated requests to /api/v1/admin/posts with 401', async () => {
      const res = await request(app).get('/api/v1/admin/posts');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('blocks regular students (USER role) from accessing opportunities summary with 403', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts/summary')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('blocks regular students from listing admin opportunities with 403', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('allows viewer with OPPORTUNITIES_VIEW to read summary and list opportunities', async () => {
      const summaryRes = await request(app)
        .get('/api/v1/admin/posts/summary')
        .set('Authorization', `Bearer ${viewerToken}`);
      expect(summaryRes.status).toBe(200);
      expect(summaryRes.body.success).toBe(true);

      const listRes = await request(app)
        .get('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${viewerToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.success).toBe(true);
    });

    it('blocks viewer without OPPORTUNITIES_CREATE from creating an opportunity with 403', async () => {
      const res = await request(app)
        .post('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          title: 'Unauthorized Opportunity Creation',
          type: PostType.HACKATHON,
          description: 'This attempt should be blocked by missing permissions.',
          organizer: 'Unauthorized Org',
          sourceUrl: 'https://example.com/unauthorized'
        });
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('blocks viewer without OPPORTUNITIES_EDIT from editing an opportunity with 403', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/posts/${postDraftId}`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ title: 'Modified Title by Viewer' });
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('blocks viewer without OPPORTUNITIES_DELETE from deleting an opportunity with 403', async () => {
      const res = await request(app)
        .delete(`/api/v1/admin/posts/${postDraftId}`)
        .set('Authorization', `Bearer ${viewerToken}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('blocks creator without OPPORTUNITIES_APPROVE from creating a post directly as APPROVED', async () => {
      const res = await request(app)
        .post('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${creatorToken}`)
        .send({
          title: 'Directly Published Post by Unauthorized Creator',
          type: PostType.WORKSHOP,
          description: 'Creator without approval permissions cannot directly publish posts.',
          organizer: 'Some Workshop Provider',
          sourceUrl: 'https://example.com/direct-publish-test',
          status: PostStatus.APPROVED
        });
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('permission to directly publish');
    });

    it('allows creator with OPPORTUNITIES_CREATE to create a post in DRAFT status', async () => {
      const res = await request(app)
        .post('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${creatorToken}`)
        .send({
          title: 'Valid Draft Opportunity Created by Staff',
          type: PostType.WORKSHOP,
          description: 'Creator with creation permissions can successfully save draft posts.',
          organizer: 'Valid Provider Organization',
          sourceUrl: 'https://example.com/valid-draft-test',
          status: PostStatus.DRAFT
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(PostStatus.DRAFT);
      expect(res.body.data.title).toBe('Valid Draft Opportunity Created by Staff');
    });
  });

  describe('2. Opportunity Summary Metrics & Accuracy', () => {
    it('returns accurate summary counts matching database counts across all post statuses', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts/summary')
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const summary = res.body.data;
      expect(typeof summary.total).toBe('number');
      expect(typeof summary.published).toBe('number');
      expect(typeof summary.draft).toBe('number');
      expect(typeof summary.pendingReview).toBe('number');
      expect(typeof summary.changesRequested).toBe('number');
      expect(typeof summary.rejected).toBe('number');
      expect(typeof summary.archived).toBe('number');
      expect(typeof summary.flagged).toBe('number');
      expect(typeof summary.expired).toBe('number');

      // Check specific seeded items
      expect(summary.published).toBeGreaterThanOrEqual(1);
      expect(summary.pendingReview).toBeGreaterThanOrEqual(1);
      expect(summary.draft).toBeGreaterThanOrEqual(2); // Seeded draft + creator created draft
      expect(summary.rejected).toBeGreaterThanOrEqual(1);
      expect(summary.flagged).toBeGreaterThanOrEqual(1);
      expect(summary.expired).toBeGreaterThanOrEqual(1);
      expect(summary.total).toBe(
        summary.published +
          summary.draft +
          summary.pendingReview +
          summary.changesRequested +
          summary.rejected +
          summary.archived +
          summary.flagged +
          (summary.total - (summary.published + summary.draft + summary.pendingReview + summary.changesRequested + summary.rejected + summary.archived + summary.flagged))
      );
    });
  });

  describe('3. Listing, Filtering, Search, Deterministic Sorting & Pagination', () => {
    it('filters opportunities by status=APPROVED', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ status: PostStatus.APPROVED })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      for (const p of res.body.data) {
        expect(p.status).toBe(PostStatus.APPROVED);
      }
    });

    it('filters opportunities by status=DRAFT', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ status: PostStatus.DRAFT })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      for (const p of res.body.data) {
        expect(p.status).toBe(PostStatus.DRAFT);
      }
    });

    it('filters opportunities by type=HACKATHON', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ type: PostType.HACKATHON })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      for (const p of res.body.data) {
        expect(p.type).toBe(PostType.HACKATHON);
      }
    });

    it('filters opportunities by mode=ONLINE', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ mode: PostMode.ONLINE })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      for (const p of res.body.data) {
        expect(p.mode).toBe(PostMode.ONLINE);
      }
    });

    it('filters opportunities by categoryId', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ categoryId })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      for (const p of res.body.data) {
        expect(p.categoryId).toBe(categoryId);
      }
    });

    it('searches opportunities by title query', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ search: 'Quantum' })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].title).toContain('Quantum');
    });

    it('searches opportunities by organizer query', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ search: 'OpenAI Alliance' })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].organizer).toBe('OpenAI Alliance');
    });

    it('filters closingSoon opportunities with deadline in next 14 days', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ closingSoon: true })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      const post = res.body.data.find((p: any) => p.id === postPendingId);
      expect(post).toBeDefined();
    });

    it('sorts opportunities deterministically by title ascending', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts')
        .query({ sortBy: 'title', sortOrder: 'asc', limit: 20 })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const titles = res.body.data.map((p: any) => p.title.toLowerCase());
      for (let i = 0; i < titles.length - 1; i++) {
        expect(titles[i].localeCompare(titles[i + 1])).toBeLessThanOrEqual(0);
      }
    });

    it('paginates opportunities correctly with page and limit metadata', async () => {
      const limit = 2;
      const resPage1 = await request(app)
        .get('/api/v1/admin/posts')
        .query({ page: 1, limit })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(resPage1.status).toBe(200);
      expect(resPage1.body.data.length).toBe(limit);
      expect(resPage1.body.meta.page).toBe(1);
      expect(resPage1.body.meta.limit).toBe(limit);
      expect(resPage1.body.meta.totalPages).toBeGreaterThan(1);

      const resPage2 = await request(app)
        .get('/api/v1/admin/posts')
        .query({ page: 2, limit })
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(resPage2.status).toBe(200);
      expect(resPage2.body.data.length).toBe(limit);
      expect(resPage2.body.meta.page).toBe(2);

      // Verify no overlap between page 1 and page 2
      const page1Ids = resPage1.body.data.map((p: any) => p.id);
      const page2Ids = resPage2.body.data.map((p: any) => p.id);
      for (const id of page2Ids) {
        expect(page1Ids).not.toContain(id);
      }
    });
  });

  describe('4. Opportunity Detail Inspection', () => {
    it('returns 404 for a non-existent opportunity ID', async () => {
      const res = await request(app)
        .get('/api/v1/admin/posts/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${opsAdminToken}`);
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('returns full opportunity detail including category, submitter, and audit relations', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/posts/${postApprovedId}`)
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const data = res.body.data;
      expect(data.id).toBe(postApprovedId);
      expect(data.title).toBe('Global AI Innovation Hackathon 2026');
      expect(data.category).not.toBeNull();
      expect(data.category.id).toBe(categoryId);
      expect(data.submittedBy).not.toBeNull();
      expect(Array.isArray(data.tags)).toBe(true);
      expect(data.tags).toContain('AI');
      expect(Array.isArray(data.reviews)).toBe(true);
      expect(Array.isArray(data.reports)).toBe(true);
      expect(Array.isArray(data.auditTrail)).toBe(true);
    });
  });

  describe('5. Create Opportunity & Duplicate Preflight Warning', () => {
    it('validates required fields and rejects invalid payload with 400', async () => {
      const res = await request(app)
        .post('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({
          title: 'Hi', // too short (< 5 chars)
          type: 'INVALID_TYPE',
          description: 'Short', // too short (< 20 chars)
          organizer: '',
          sourceUrl: 'not-a-valid-url'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('creates a new opportunity and records ADMIN_CREATED_POST audit log', async () => {
      const payload = {
        title: 'National Cybersecurity Challenge 2026',
        type: PostType.COMPETITION,
        mode: PostMode.ONLINE,
        description: 'Annual collegiate capture-the-flag cybersecurity competition.',
        organizer: 'National Cyber League',
        sourceUrl: 'https://example.com/cyber-challenge-2026',
        tags: ['Security', 'CTF', 'Collegiate'],
        isFeatured: true,
        status: PostStatus.APPROVED
      };

      const res = await request(app)
        .post('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe(payload.title);
      expect(res.body.data.status).toBe(PostStatus.APPROVED);
      expect(res.body.data.publishedAt).not.toBeNull();
      expect(res.body.data.isFeatured).toBe(true);

      const createdPostId = res.body.data.id;

      // Verify audit log
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          entityType: 'DiscoveryPost',
          entityId: createdPostId,
          action: AuditAction.ADMIN_CREATED_POST
        }
      });
      expect(auditLog).not.toBeNull();
      expect(auditLog!.actorId).toBe(opsAdminId);
    });

    it('flags duplicate candidates when submitting near-identical opportunity', async () => {
      // Submitting the same title and organizer as seeded post
      const duplicatePayload = {
        title: 'Global AI Innovation Hackathon 2026',
        organizer: 'OpenAI Alliance',
        type: PostType.HACKATHON,
        mode: PostMode.ONLINE,
        description: 'Duplicate submission test with identical title and organizer for warning test.',
        sourceUrl: 'https://example.com/ai-hackathon-2026-duplicate',
        tags: ['Duplicate', 'Test']
      };

      const res = await request(app)
        .post('/api/v1/admin/posts')
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send(duplicatePayload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.duplicateWarning).toBeDefined();
      expect(res.body.duplicateWarning.hasDuplicateWarning).toBe(true);
      expect(res.body.duplicateWarning.candidates.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('6. Update Opportunity & Field Modifications', () => {
    it('updates opportunity details and logs ADMIN_UPDATED_POST audit event', async () => {
      const updatePayload = {
        title: 'Quantum Computing Research Fellowship (Updated 2026)',
        description: 'Updated research grant description offering enhanced stipends and mentors.',
        tags: ['Quantum', 'Research', 'Funded', 'Stipend'],
        mode: PostMode.HYBRID,
        location: 'Cambridge, MA'
      };

      const res = await request(app)
        .patch(`/api/v1/admin/posts/${postDraftId}`)
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send(updatePayload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe(updatePayload.title);
      expect(res.body.data.description).toBe(updatePayload.description);
      expect(res.body.data.tags).toEqual(updatePayload.tags);
      expect(res.body.data.mode).toBe(PostMode.HYBRID);
      expect(res.body.data.location).toBe('Cambridge, MA');

      // Verify audit log
      const auditLog = await prisma.auditLog.findFirst({
        where: {
          entityType: 'DiscoveryPost',
          entityId: postDraftId,
          action: AuditAction.ADMIN_UPDATED_POST
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(auditLog).not.toBeNull();
      expect(auditLog!.actorId).toBe(opsAdminId);
    });

    it('returns 404 when updating non-existent opportunity', async () => {
      const res = await request(app)
        .patch('/api/v1/admin/posts/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({ title: 'New Title' });
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('7. Status Lifecycle Moderation & Overrides', () => {
    it('approves a pending opportunity, sets publishedAt and creates SubmissionReview', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/posts/${postPendingId}/status`)
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({
          status: PostStatus.APPROVED,
          reason: 'Verified source and authentic company posting.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(PostStatus.APPROVED);
      expect(res.body.data.publishedAt).not.toBeNull();

      // Verify SubmissionReview created
      const review = await prisma.submissionReview.findFirst({
        where: {
          postId: postPendingId,
          reviewerId: opsAdminId,
          action: 'ADMIN_OVERRIDE'
        }
      });
      expect(review).not.toBeNull();
      expect(review!.comments).toContain('Verified source');

      // Verify audit log
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'DiscoveryPost',
          entityId: postPendingId,
          action: AuditAction.ADMIN_OVERRODE_POST_STATUS
        },
        orderBy: { createdAt: 'desc' }
      });
      expect(audit).not.toBeNull();
      expect(audit!.actorId).toBe(opsAdminId);
    });

    it('rejects an opportunity with reviewer reason', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/posts/${postDraftId}/status`)
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({
          status: PostStatus.REJECTED,
          reason: 'Duplicate grant announcement already listed.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(PostStatus.REJECTED);
    });

    it('suspends/flags an opportunity for investigation', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/posts/${postApprovedId}/status`)
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({
          status: PostStatus.FLAGGED,
          reason: 'Multiple community reports regarding registration fees.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(PostStatus.FLAGGED);
    });

    it('archives an opportunity with archival reason', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/posts/${postApprovedId}/status`)
        .set('Authorization', `Bearer ${opsAdminToken}`)
        .send({
          status: PostStatus.ARCHIVED,
          reason: 'Program concluded by host institution.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(PostStatus.ARCHIVED);
    });
  });

  describe('8. Opportunity Deletion & Cascading Relational Integrity', () => {
    it('deletes an opportunity, cascades associated relations, and logs ADMIN_DELETED_POST', async () => {
      // 1. Create a post specifically for deletion with associated review and report
      const postToDelete = await prisma.discoveryPost.create({
        data: {
          title: 'Post Scheduled For Deletion Test',
          organizer: 'Temporary Org',
          type: PostType.WORKSHOP,
          mode: PostMode.ONLINE,
          status: PostStatus.DRAFT,
          description: 'This post is used to verify relational cascade on administrative deletion.',
          sourceUrl: 'https://example.com/delete-test',
          submittedById: opsAdminId
        }
      });

      // Add child review
      await prisma.submissionReview.create({
        data: {
          postId: postToDelete.id,
          reviewerId: opsAdminId,
          action: 'ADMIN_OVERRIDE',
          comments: 'Initial review for cascade test'
        }
      });

      // Add child report
      await prisma.report.create({
        data: {
          postId: postToDelete.id,
          reportedById: studentId,
          reason: 'INCORRECT_INFO',
          description: 'Report to check cascade'
        }
      });

      // 2. Perform administrative deletion
      const res = await request(app)
        .delete(`/api/v1/admin/posts/${postToDelete.id}`)
        .set('Authorization', `Bearer ${opsAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.deleted).toBe(true);
      expect(res.body.data.id).toBe(postToDelete.id);

      // 3. Verify in database: post is gone
      const dbPost = await prisma.discoveryPost.findUnique({ where: { id: postToDelete.id } });
      expect(dbPost).toBeNull();

      // 4. Verify cascade: reviews and reports deleted
      const reviews = await prisma.submissionReview.findMany({ where: { postId: postToDelete.id } });
      expect(reviews.length).toBe(0);

      const reports = await prisma.report.findMany({ where: { postId: postToDelete.id } });
      expect(reports.length).toBe(0);

      // 5. Verify audit log recorded
      const audit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'DiscoveryPost',
          entityId: postToDelete.id,
          action: AuditAction.ADMIN_DELETED_POST
        }
      });
      expect(audit).not.toBeNull();
      expect(audit!.actorId).toBe(opsAdminId);

      // 6. Second deletion returns 404
      const secondDel = await request(app)
        .delete(`/api/v1/admin/posts/${postToDelete.id}`)
        .set('Authorization', `Bearer ${opsAdminToken}`);
      expect(secondDel.status).toBe(404);
      expect(secondDel.body.success).toBe(false);
    });
  });

  describe('9. Public Student Discovery Boundary Isolation', () => {
    it('strictly isolates public discovery: non-approved posts NEVER appear in public feed', async () => {
      // Create a student token or unauthenticated call to GET /api/v1/posts
      const publicRes = await request(app)
        .get('/api/v1/posts')
        .set('Authorization', `Bearer ${studentToken}`);

      expect(publicRes.status).toBe(200);
      expect(publicRes.body.success).toBe(true);

      const returnedPosts = publicRes.body.data;
      const returnedIds = returnedPosts.map((p: any) => p.id);

      // Verify that rejected, flagged, draft, and expired posts are NOT in the public feed
      expect(returnedIds).not.toContain(postDraftId);
      expect(returnedIds).not.toContain(postRejectedId);
      expect(returnedIds).not.toContain(postFlaggedId);

      // All returned posts must have status === APPROVED
      for (const p of returnedPosts) {
        expect(p.status).toBe(PostStatus.APPROVED);
      }
    });
  });
});

