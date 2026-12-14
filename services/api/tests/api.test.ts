import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcryptjs';
import { UserRole, PostStatus } from '@nxtopp/shared';
import { RbacBootstrapService } from '../src/modules/rbac/rbac.bootstrap';

const app = createApp();

describe('NxtOpp Core API & Moderation Lifecycle Tests', () => {
  let adminToken: string;
  let ambassadorToken: string;
  let userToken: string;
  let user2Token: string;

  let adminId: string;
  let ambassadorId: string;
  let userId: string;
  let user2Id: string;

  let categoryId: string;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';

    // Clean DB
    await prisma.auditLog.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.savedPost.deleteMany();
    await prisma.report.deleteMany();
    await prisma.updateSuggestion.deleteMany();
    await prisma.submissionReview.deleteMany();
    await prisma.verification.deleteMany();
    await prisma.discoveryPost.deleteMany();
    await prisma.profile.deleteMany();
    await prisma.category.deleteMany();
    await prisma.institution.deleteMany();
    await prisma.user.deleteMany();

    const passwordHash = await bcrypt.hash('Password123!', 10);
    await RbacBootstrapService.ensureBootstrap();
    const adminSystemRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });

    // Create Category
    const cat = await prisma.category.create({
      data: {
        name: 'AI & Research',
        slug: 'ai-research',
        description: 'AI, ML, and Research opportunities'
      }
    });
    categoryId = cat.id;

    // Create Admin
    const admin = await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'test.admin@nxtopp.org',
        passwordHash,
        role: UserRole.ADMIN,
        roleAssignments: { create: { roleId: adminSystemRole.id } }
      }
    });
    adminId = admin.id;

    // Create Ambassador
    const ambassador = await prisma.user.create({
      data: {
        name: 'Satyam Ambassador',
        email: 'test.ambassador@nxtopp.org',
        passwordHash,
        role: UserRole.AMBASSADOR
      }
    });
    ambassadorId = ambassador.id;

    // Create User 1
    const user = await prisma.user.create({
      data: {
        name: 'Aarav Student',
        email: 'test.student@nxtopp.org',
        passwordHash,
        role: UserRole.USER
      }
    });
    userId = user.id;

    // Create User 2
    const user2 = await prisma.user.create({
      data: {
        name: 'Ananya Student',
        email: 'test.student2@nxtopp.org',
        passwordHash,
        role: UserRole.USER
      }
    });
    user2Id = user2.id;

    // Logins
    const adminRes = await request(app).post('/api/v1/auth/login').send({
      email: 'test.admin@nxtopp.org',
      password: 'Password123!'
    });
    adminToken = adminRes.body.data.accessToken;

    const ambRes = await request(app).post('/api/v1/auth/login').send({
      email: 'test.ambassador@nxtopp.org',
      password: 'Password123!'
    });
    ambassadorToken = ambRes.body.data.accessToken;

    const userRes = await request(app).post('/api/v1/auth/login').send({
      email: 'test.student@nxtopp.org',
      password: 'Password123!'
    });
    userToken = userRes.body.data.accessToken;

    const user2Res = await request(app).post('/api/v1/auth/login').send({
      email: 'test.student2@nxtopp.org',
      password: 'Password123!'
    });
    user2Token = user2Res.body.data.accessToken;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. Authentication & Registration', () => {
    it('should register a new user successfully', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'New Student',
        email: 'new.student@nxtopp.org',
        password: 'Password123!'
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe('new.student@nxtopp.org');
      expect(res.body.data.user.role).toBe(UserRole.USER);
      expect(res.body.data.accessToken).toBeDefined();
    });

    it('should reject registration with duplicate email', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        name: 'Duplicate Student',
        email: 'test.student@nxtopp.org',
        password: 'Password123!'
      });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('EMAIL_EXISTS');
    });

    it('should reject login with wrong password', async () => {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'test.student@nxtopp.org',
        password: 'WrongPassword!'
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should access protected /me route with valid token', async () => {
      const res = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe('test.student@nxtopp.org');
    });

    it('should update user profile via PATCH /me', async () => {
      const res = await request(app)
        .patch('/api/v1/me')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          degree: 'B.Tech CS',
          department: 'Computer Science',
          skills: ['Python', 'TypeScript', 'React'],
          interests: ['AI', 'Hackathons']
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.profile.degree).toBe('B.Tech CS');
      expect(res.body.data.profile.skills).toContain('TypeScript');
    });
  });

  describe('2. RBAC (Role-Based Access Control)', () => {
    it('USER cannot access Ambassador review queue', async () => {
      const res = await request(app)
        .get('/api/v1/ambassador/review-queue')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('USER cannot access Admin endpoints', async () => {
      const res = await request(app)
        .get('/api/v1/admin/users')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('AMBASSADOR cannot access Admin-only audit logs or user suspension', async () => {
      const res = await request(app)
        .get('/api/v1/admin/audit-logs')
        .set('Authorization', `Bearer ${ambassadorToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('AMBASSADOR can access Ambassador review queue', async () => {
      const res = await request(app)
        .get('/api/v1/ambassador/review-queue')
        .set('Authorization', `Bearer ${ambassadorToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('3. Discovery Submission & Duplicate Detection', () => {
    let createdPostId: string;

    it('User can submit a new opportunity', async () => {
      const res = await request(app)
        .post('/api/v1/posts')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          title: 'Google Summer of Code 2027 Open Mentorship',
          type: 'FELLOWSHIP',
          description:
            'A global, online program focused on bringing new contributors into open source software development.',
          organizer: 'Google Open Source',
          sourceUrl: 'https://summerofcode.withgoogle.com/get-started',
          mode: 'ONLINE',
          deadline: '2027-04-01T23:59:59.000Z',
          tags: ['OpenSource', 'Google', 'GSoC', 'Remote'],
          categoryId
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe(PostStatus.PENDING_REVIEW);
      expect(res.body.data.title).toBe('Google Summer of Code 2027 Open Mentorship');
      createdPostId = res.body.data.id;
    });

    it('returns published discovery posts in the shared paginated response envelope', async () => {
      const publishedPost = await prisma.discoveryPost.create({
        data: {
          title: 'Published API Contract Opportunity',
          type: 'HACKATHON',
          description: 'A published opportunity used to verify the public discovery response contract.',
          organizer: 'NxtOpp Test Organization',
          sourceUrl: 'https://example.com/published-api-contract',
          mode: 'ONLINE',
          status: PostStatus.APPROVED,
          publishedAt: new Date(),
          submittedById: userId,
          categoryId
        }
      });

      const res = await request(app).get('/api/v1/posts?page=1&limit=1');
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        meta: {
          page: 1,
          limit: 1,
          total: 1,
          totalPages: 1
        }
      });
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({
        id: publishedPost.id,
        title: 'Published API Contract Opportunity',
        status: PostStatus.APPROVED
      });
    });

    it('filters published discovery posts by categoryId', async () => {
      const otherCategory = await prisma.category.create({
        data: {
          name: 'Design',
          slug: 'design',
          description: 'Design opportunities'
        }
      });
      const otherCategoryPost = await prisma.discoveryPost.create({
        data: {
          title: 'Published Design Opportunity',
          type: 'WORKSHOP',
          description: 'A published opportunity assigned to a different category.',
          organizer: 'NxtOpp Design Organization',
          sourceUrl: 'https://example.com/published-design-opportunity',
          mode: 'ONLINE',
          status: PostStatus.APPROVED,
          publishedAt: new Date(),
          submittedById: userId,
          categoryId: otherCategory.id
        }
      });

      const matchingRes = await request(app).get(`/api/v1/posts?categoryId=${categoryId}`);
      expect(matchingRes.status).toBe(200);
      expect(matchingRes.body.success).toBe(true);
      expect(matchingRes.body.meta.total).toBe(1);
      expect(matchingRes.body.data[0].categoryId).toBe(categoryId);
      expect(matchingRes.body.data.map((post: any) => post.id)).not.toContain(otherCategoryPost.id);

      const nonMatchingRes = await request(app).get(`/api/v1/posts?categoryId=${otherCategory.id}`);
      expect(nonMatchingRes.status).toBe(200);
      expect(nonMatchingRes.body.success).toBe(true);
      expect(nonMatchingRes.body.meta.total).toBe(1);
      expect(nonMatchingRes.body.data).toMatchObject([{ id: otherCategoryPost.id, categoryId: otherCategory.id }]);
    });

    it('rejects malformed categoryId filters', async () => {
      const res = await request(app).get('/api/v1/posts?categoryId=not-a-uuid');

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        success: false,
        error: { code: 'VALIDATION_ERROR' }
      });
    });

    it('Pending submission must NOT be visible on public GET /posts', async () => {
      const res = await request(app).get('/api/v1/posts');
      expect(res.status).toBe(200);
      const ids = res.body.data.map((p: any) => p.id);
      expect(ids).not.toContain(createdPostId);
    });

    it('User can see their own pending submission on GET /me/submissions', async () => {
      const res = await request(app)
        .get('/api/v1/me/submissions')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      const found = res.body.data.find((p: any) => p.id === createdPostId);
      expect(found).toBeDefined();
      expect(found.status).toBe(PostStatus.PENDING_REVIEW);
    });

    it('Duplicate warning is triggered on submitting duplicate URL / title', async () => {
      const res = await request(app)
        .post('/api/v1/posts')
        .set('Authorization', `Bearer ${user2Token}`)
        .send({
          title: 'Google Summer of Code 2027 Program',
          type: 'FELLOWSHIP',
          description:
            'Global online program by Google for student developers worldwide.',
          organizer: 'Google Open Source',
          sourceUrl: 'https://summerofcode.withgoogle.com/get-started?utm_source=telegram&utm_medium=channel',
          mode: 'ONLINE',
          deadline: '2027-04-01T23:59:59.000Z',
          tags: ['GSoC'],
          categoryId
        });

      expect(res.status).toBe(201);
      expect(res.body.duplicateWarning).toBeDefined();
      expect(res.body.duplicateWarning.hasDuplicateWarning).toBe(true);
      expect(res.body.duplicateWarning.warningMessage).toContain('similar discovery may already exist');
    });
  });

  describe('4. Ambassador Verification Lifecycle', () => {
    let testSubmissionId: string;

    beforeEach(async () => {
      const post = await prisma.discoveryPost.create({
        data: {
          title: 'AI Robotics Workshop at IIT Delhi 2026',
          type: 'WORKSHOP',
          description: 'Hands-on hardware and ROS2 robotics workshop organized by IIT Delhi robotics club.',
          organizer: 'IIT Delhi Robotics Club',
          sourceUrl: 'https://robotics.iitd.ac.in/workshop-2026',
          location: 'IIT Delhi',
          mode: 'IN_PERSON',
          deadline: new Date('2026-11-10T18:00:00.000Z'),
          status: PostStatus.PENDING_REVIEW,
          submittedById: userId,
          categoryId
        }
      });
      testSubmissionId = post.id;
    });

    it('Ambassador can request changes on a submission', async () => {
      const res = await request(app)
        .post(`/api/v1/ambassador/reviews/${testSubmissionId}/request-changes`)
        .set('Authorization', `Bearer ${ambassadorToken}`)
        .send({
          comments: 'Please add exact room venue and prerequisite ROS installation requirements.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const postInDb = await prisma.discoveryPost.findUnique({ where: { id: testSubmissionId } });
      expect(postInDb?.status).toBe(PostStatus.CHANGES_REQUESTED);

      // Notification sent to author
      const notifs = await prisma.notification.findMany({ where: { userId } });
      expect(notifs.some((n) => n.title.includes('Changes Requested'))).toBe(true);
    });

    it('User can edit and resubmit when CHANGES_REQUESTED', async () => {
      // First set to CHANGES_REQUESTED
      await prisma.discoveryPost.update({
        where: { id: testSubmissionId },
        data: { status: PostStatus.CHANGES_REQUESTED }
      });

      const res = await request(app)
        .patch(`/api/v1/posts/${testSubmissionId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          description:
            'Hands-on hardware and ROS2 robotics workshop at Block IV Lab 204. Laptop with Ubuntu 22.04 required.'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(PostStatus.PENDING_REVIEW);
    });

    it('Ambassador can approve submission -> becomes PUBLISHED/APPROVED with Verification record', async () => {
      const res = await request(app)
        .post(`/api/v1/ambassador/reviews/${testSubmissionId}/approve`)
        .set('Authorization', `Bearer ${ambassadorToken}`)
        .send({
          notes: 'Source verified on IIT Delhi robotics department page.',
          checklist: {
            sourceVerified: true,
            deadlineAccurate: true,
            eligibilityClear: true,
            noDuplicateFound: true,
            contentLegitimate: true
          }
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const postInDb = await prisma.discoveryPost.findUnique({
        where: { id: testSubmissionId },
        include: { verification: true }
      });
      expect(postInDb?.status).toBe(PostStatus.APPROVED);
      expect(postInDb?.publishedAt).toBeDefined();
      expect(postInDb?.verification?.status).toBe('APPROVED');
      expect(postInDb?.verification?.ambassadorId).toBe(ambassadorId);

      // Now visible on public GET /posts
      const publicPosts = await request(app).get('/api/v1/posts');
      const found = publicPosts.body.data.find((p: any) => p.id === testSubmissionId);
      expect(found).toBeDefined();
      expect(found.verification).toBeDefined();
      expect(found.verification.ambassador.name).toBe('Satyam Ambassador');
    });

    it('Ambassador can reject submission with reasons', async () => {
      const res = await request(app)
        .post(`/api/v1/ambassador/reviews/${testSubmissionId}/reject`)
        .set('Authorization', `Bearer ${ambassadorToken}`)
        .send({
          comments: 'Registration link is broken and domain appears expired.'
        });

      expect(res.status).toBe(200);
      const postInDb = await prisma.discoveryPost.findUnique({ where: { id: testSubmissionId } });
      expect(postInDb?.status).toBe(PostStatus.REJECTED);
    });
  });

  describe('5. Saving & Bookmarking Flow', () => {
    let publicPostId: string;

    beforeAll(async () => {
      const post = await prisma.discoveryPost.create({
        data: {
          title: 'Quantum Computing Winter School 2026',
          type: 'CONFERENCE',
          description: 'Winter school on quantum algorithms and circuit synthesis.',
          organizer: 'IBM Quantum & IISc',
          sourceUrl: 'https://quantum-winter.iisc.ac.in',
          mode: 'ONLINE',
          status: PostStatus.APPROVED,
          publishedAt: new Date(),
          submittedById: adminId
        }
      });
      publicPostId = post.id;
    });

    it('User can save a discovery post', async () => {
      const res = await request(app)
        .post(`/api/v1/posts/${publicPostId}/save`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const savedRes = await request(app)
        .get('/api/v1/me/saved')
        .set('Authorization', `Bearer ${userToken}`);

      expect(savedRes.status).toBe(200);
      expect(savedRes.body.data.some((s: any) => s.post.id === publicPostId)).toBe(true);
    });

    it('Saving again is idempotent (no duplicate crash)', async () => {
      const res = await request(app)
        .post(`/api/v1/posts/${publicPostId}/save`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
    });

    it('User can unsave a post', async () => {
      const res = await request(app)
        .delete(`/api/v1/posts/${publicPostId}/save`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);

      const savedRes = await request(app)
        .get('/api/v1/me/saved')
        .set('Authorization', `Bearer ${userToken}`);

      expect(savedRes.body.data.some((s: any) => s.post.id === publicPostId)).toBe(false);
    });
  });

  describe('6. Suggest Update & Report Workflows', () => {
    let postToReportId: string;

    beforeAll(async () => {
      const post = await prisma.discoveryPost.create({
        data: {
          title: 'International Cybersecurity Summit 2026',
          type: 'CONFERENCE',
          description: 'Annual global summit on digital resilience and zero trust architectures.',
          organizer: 'Global Cyber Forum',
          sourceUrl: 'https://cyberforum2026.org',
          mode: 'ONLINE',
          status: PostStatus.APPROVED,
          publishedAt: new Date(),
          submittedById: userId
        }
      });
      postToReportId = post.id;
    });

    it('User can suggest an update', async () => {
      const res = await request(app)
        .post(`/api/v1/posts/${postToReportId}/update-suggestion`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({
          type: 'DEADLINE_CHANGED',
          description: 'Organizers extended application deadline to Nov 30.',
          proposedChanges: { deadline: '2026-11-30T23:59:59.000Z' }
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.type).toBe('DEADLINE_CHANGED');
    });

    it('Ambassador can review and approve update suggestion', async () => {
      const updateSuggestions = await prisma.updateSuggestion.findMany({
        where: { postId: postToReportId }
      });
      const suggestionId = updateSuggestions[0].id;

      const res = await request(app)
        .post(`/api/v1/ambassador/update-requests/${suggestionId}/review`)
        .set('Authorization', `Bearer ${ambassadorToken}`)
        .send({
          status: 'APPROVED',
          applyChanges: true,
          updatedFields: { deadline: '2026-11-30T23:59:59.000Z' }
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('User can report a discovery post', async () => {
      const res = await request(app)
        .post(`/api/v1/posts/${postToReportId}/report`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({
          reason: 'INCORRECT_INFO',
          description: 'Venue changed from Hall A to Convention Center.'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe('INCORRECT_INFO');
    });
  });

  describe('7. Admin Overrides & Audit Logs', () => {
    let testPostId: string;

    beforeAll(async () => {
      const p = await prisma.discoveryPost.create({
        data: {
          title: 'Suspicious Contest Post 2026',
          type: 'COMPETITION',
          description: 'Contest test post description.',
          organizer: 'Unknown Entity',
          sourceUrl: 'https://test-contest.org',
          mode: 'ONLINE',
          status: PostStatus.PENDING_REVIEW,
          submittedById: userId
        }
      });
      testPostId = p.id;
    });

    it('Admin can override post status and action generates an audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/posts/${testPostId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: PostStatus.APPROVED,
          reason: 'Admin verified through institutional partnership'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const logsRes = await request(app)
        .get('/api/v1/admin/audit-logs')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(logsRes.status).toBe(200);
      expect(logsRes.body.data.some((l: any) => l.action === 'ADMIN_OVERRODE_POST_STATUS')).toBe(true);
    });

    it('Admin can suspend and reactivate a user', async () => {
      const suspendRes = await request(app)
        .patch(`/api/v1/admin/users/${user2Id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'SUSPENDED' });

      expect(suspendRes.status).toBe(200);

      // Suspended user cannot access protected endpoints
      const blockedRes = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${user2Token}`);

      expect(blockedRes.status).toBe(403);
      expect(blockedRes.body.error.code).toBe('ACCOUNT_SUSPENDED');

      // Reactivate user
      const activateRes = await request(app)
        .patch(`/api/v1/admin/users/${user2Id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'ACTIVE' });

      expect(activateRes.status).toBe(200);
    });
  });
});
