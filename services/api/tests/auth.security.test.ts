import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { SessionService } from '../src/modules/auth/session.service';
import { signAccessToken, signRefreshToken } from '../src/lib/jwt';
import { UserRole, UserStatus } from '@nxtopp/shared';

const app = createApp();

describe('Auth Security & Session Verification (Task 7)', () => {
  let activeUser: any;
  let suspendedUser: any;
  let otherUser: any;
  let passwordHash: string;

  beforeAll(async () => {
    // Database is isolated via setup.ts (test.db)
    passwordHash = await bcrypt.hash('Password123!', 10);

    // Clean existing test auth data
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany({
      where: {
        email: {
          in: ['security.user@nxtopp.org', 'suspended.user@nxtopp.org', 'other.user@nxtopp.org']
        }
      }
    });

    activeUser = await prisma.user.create({
      data: {
        name: 'Security User',
        email: 'security.user@nxtopp.org',
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });

    suspendedUser = await prisma.user.create({
      data: {
        name: 'Suspended User',
        email: 'suspended.user@nxtopp.org',
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.SUSPENDED
      }
    });

    otherUser = await prisma.user.create({
      data: {
        name: 'Other User',
        email: 'other.user@nxtopp.org',
        passwordHash,
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. Refresh Rotation and Concurrency', () => {
    it('verifies that rotating a refresh token invalidates the previous token and yields exactly one valid new token', async () => {
      // Login to get an active session
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: activeUser.email,
        password: 'Password123!'
      });
      expect(loginRes.status).toBe(200);
      const initialRefreshToken = loginRes.body.data.refreshToken;
      expect(initialRefreshToken).toBeDefined();

      // Rotate token
      const refreshRes = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: initialRefreshToken
      });
      expect(refreshRes.status).toBe(200);
      const nextRefreshToken = refreshRes.body.data.refreshToken;
      expect(nextRefreshToken).toBeDefined();
      expect(nextRefreshToken).not.toBe(initialRefreshToken);

      // Verify the new token is valid for protected routes
      const meRes = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`);
      expect(meRes.status).toBe(200);

      // Attempting to reuse the old initialRefreshToken must fail with REFRESH_TOKEN_REUSED
      const reuseRes = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: initialRefreshToken
      });
      expect(reuseRes.status).toBe(401);
      expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

      // Reuse detection must have revoked all sessions for the user, so even nextRefreshToken is now revoked
      const subsequentRes = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: nextRefreshToken
      });
      expect(subsequentRes.status).toBe(401);
      expect(subsequentRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');
    });

    it('tests concurrent refresh requests: verifies atomic single-winner rotation and reuse revocation', async () => {
      // Create fresh session
      const loginRes = await request(app).post('/api/v1/auth/login').send({
        email: activeUser.email,
        password: 'Password123!'
      });
      expect(loginRes.status).toBe(200);
      const tokenToRace = loginRes.body.data.refreshToken;

      // Fire 2 concurrent refresh requests with the exact same refresh token
      const [res1, res2] = await Promise.all([
        request(app).post('/api/v1/auth/refresh').send({ refreshToken: tokenToRace }),
        request(app).post('/api/v1/auth/refresh').send({ refreshToken: tokenToRace })
      ]);

      const statuses = [res1.status, res2.status];
      // Exactly one must succeed (200) and the other must be detected as reuse/race (401)
      expect(statuses).toContain(200);
      expect(statuses).toContain(401);

      const rejectedRes = res1.status === 401 ? res1 : res2;
      expect(rejectedRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

      // Because the loser detected token race/reuse, reuse detection triggers and revokes the session family
      const winnerRes = res1.status === 200 ? res1 : res2;
      const winnerToken = winnerRes.body.data.refreshToken;

      const subsequentUse = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: winnerToken
      });
      expect(subsequentUse.status).toBe(401);
      expect(subsequentUse.body.error.code).toBe('REFRESH_TOKEN_REUSED');
    });

    it('confirms reuse detection prevents a revoked token from obtaining a new session', async () => {
      // Create session and immediately revoke it
      const session = await SessionService.create({
        userId: activeUser.id,
        email: activeUser.email,
        role: UserRole.USER
      });

      await SessionService.revokeCurrent(session.refreshToken);

      // Presenting the revoked token to /refresh must be rejected and must not issue a session
      const res = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: session.refreshToken
      });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('REFRESH_TOKEN_REUSED');
      expect(res.body.data).toBeUndefined();
    });
  });

  describe('2. Cookie and CSRF Protections', () => {
    it('sets cookie with HttpOnly, SameSite=Strict, and Path=/api/v1/auth for web clients', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('X-NxtOpp-Client', 'web')
        .send({
          email: activeUser.email,
          password: 'Password123!'
        });

      expect(res.status).toBe(200);
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();

      const cookieList = Array.isArray(cookies) ? cookies : [cookies as string];
      const refreshCookie = cookieList.find((c) => c?.startsWith('nxtopp_refresh_token='));
      expect(refreshCookie).toBeDefined();
      expect(refreshCookie).toContain('HttpOnly');
      expect(refreshCookie).toContain('SameSite=Strict');
      expect(refreshCookie).toContain('Path=/api/v1/auth');
      // In web response, refreshToken is omitted from JSON data payload
      expect(res.body.data.refreshToken).toBeUndefined();
      expect(res.body.data.accessToken).toBeDefined();
    });

    it('verifies cookie clearing uses matching attributes on logout', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .set('X-NxtOpp-Client', 'web')
        .send({ email: activeUser.email, password: 'Password123!' });

      const cookieList = Array.isArray(loginRes.headers['set-cookie'])
        ? loginRes.headers['set-cookie']
        : [loginRes.headers['set-cookie'] as string];
      const cookieHeader = cookieList[0].split(';')[0];

      const logoutRes = await request(app)
        .post('/api/v1/auth/logout')
        .set('X-NxtOpp-Client', 'web')
        .set('Cookie', cookieHeader)
        .send({});

      expect(logoutRes.status).toBe(200);
      const clearCookies = logoutRes.headers['set-cookie'];
      expect(clearCookies).toBeDefined();
      const clearList = Array.isArray(clearCookies) ? clearCookies : [clearCookies as string];
      const clearCookie = clearList.find((c) => c?.startsWith('nxtopp_refresh_token='));
      expect(clearCookie).toBeDefined();
      expect(clearCookie).toContain('Path=/api/v1/auth');
      expect(clearCookie).toContain('SameSite=Strict');
      // Expired or Max-Age=0
      expect(clearCookie).toMatch(/(Expires=Thu, 01 Jan 1970|Max-Age=0)/);
    });

    it('rejects cross-origin cookie authentication requests from untrusted origins', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .set('X-NxtOpp-Client', 'web')
        .send({ email: activeUser.email, password: 'Password123!' });

      const cookieHeader = loginRes.headers['set-cookie']![0].split(';')[0];

      // Malicious website sends cross-origin request with victim cookie
      const evilRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', 'https://attacker-controlled.site')
        .set('Cookie', cookieHeader)
        .send({});

      expect(evilRes.status).toBe(403);
      expect(evilRes.body.error.code).toBe('CSRF_DETECTED');
    });

    it('allows cookie authentication from allowed origins and never exposes refreshToken in response body', async () => {
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .set('X-NxtOpp-Client', 'web')
        .send({ email: activeUser.email, password: 'Password123!' });

      const cookieHeader = loginRes.headers['set-cookie']![0].split(';')[0];

      const refreshRes = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Origin', 'http://localhost:3000')
        .set('X-NxtOpp-Client', 'web')
        .set('Cookie', cookieHeader)
        .send({});

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.data.accessToken).toBeDefined();
      expect(refreshRes.body.data.refreshToken).toBeUndefined();
      expect(refreshRes.headers['set-cookie']).toBeDefined();
    });
  });

  describe('3. Protected-Route Enforcement', () => {
    it('rejects requests with missing session ID in token', async () => {
      // Craft access token without sessionId claim
      const legacyPayload = {
        userId: activeUser.id,
        email: activeUser.email,
        role: UserRole.USER,
        sessionId: ''
      };
      const token = signAccessToken(legacyPayload);

      const res = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_SESSION');
    });

    it('rejects requests with expired session ID', async () => {
      // Create session with past expiresAt
      const session = await prisma.authSession.create({
        data: {
          userId: activeUser.id,
          refreshTokenHash: 'hash-expired',
          expiresAt: new Date(Date.now() - 60_000)
        }
      });

      const token = signAccessToken({
        userId: activeUser.id,
        email: activeUser.email,
        role: UserRole.USER,
        sessionId: session.id
      });

      const res = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_SESSION');
    });

    it('rejects requests with revoked session ID', async () => {
      const session = await prisma.authSession.create({
        data: {
          userId: activeUser.id,
          refreshTokenHash: 'hash-revoked',
          expiresAt: new Date(Date.now() + 60_000),
          revokedAt: new Date()
        }
      });

      const token = signAccessToken({
        userId: activeUser.id,
        email: activeUser.email,
        role: UserRole.USER,
        sessionId: session.id
      });

      const res = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_SESSION');
    });

    it('rejects requests with mismatched session ID (session belongs to another user)', async () => {
      // Create session belonging to otherUser
      const session = await prisma.authSession.create({
        data: {
          userId: otherUser.id,
          refreshTokenHash: 'hash-other',
          expiresAt: new Date(Date.now() + 60_000)
        }
      });

      // Active user presents token referencing otherUser's session ID
      const spoofedToken = signAccessToken({
        userId: activeUser.id,
        email: activeUser.email,
        role: UserRole.USER,
        sessionId: session.id
      });

      const res = await request(app).get('/api/v1/me').set('Authorization', `Bearer ${spoofedToken}`);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_SESSION');
    });

    it('rejects suspended users against protected routes even with valid active session', async () => {
      const session = await SessionService.create({
        userId: suspendedUser.id,
        email: suspendedUser.email,
        role: UserRole.USER
      });

      const res = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${session.accessToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
    });

    it('confirms logout invalidates subsequent use of access token and refresh token', async () => {
      const session = await SessionService.create({
        userId: activeUser.id,
        email: activeUser.email,
        role: UserRole.USER
      });

      // Verify token works initially
      const preLogout = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${session.accessToken}`);
      expect(preLogout.status).toBe(200);

      // Perform logout
      const logoutRes = await request(app).post('/api/v1/auth/logout').send({
        refreshToken: session.refreshToken
      });
      expect(logoutRes.status).toBe(200);

      // Subsequent access token use must fail with INVALID_SESSION
      const postLogoutMe = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${session.accessToken}`);
      expect(postLogoutMe.status).toBe(401);
      expect(postLogoutMe.body.error.code).toBe('INVALID_SESSION');

      // Subsequent refresh token use must fail
      const postLogoutRefresh = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: session.refreshToken
      });
      expect(postLogoutRefresh.status).toBe(401);
      expect(postLogoutRefresh.body.error.code).toBe('REFRESH_TOKEN_REUSED');
    });

    it('confirms logout-all invalidates all active sessions for the user', async () => {
      // Create session 1
      const session1 = await SessionService.create({
        userId: activeUser.id,
        email: activeUser.email,
        role: UserRole.USER
      });

      // Create session 2
      const session2 = await SessionService.create({
        userId: activeUser.id,
        email: activeUser.email,
        role: UserRole.USER
      });

      // Call logout-all using session1
      const logoutAllRes = await request(app)
        .post('/api/v1/auth/logout-all')
        .set('Authorization', `Bearer ${session1.accessToken}`)
        .send({});
      expect(logoutAllRes.status).toBe(200);

      // Session 1 access token revoked
      const me1 = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${session1.accessToken}`);
      expect(me1.status).toBe(401);
      expect(me1.body.error.code).toBe('INVALID_SESSION');

      // Session 2 access token revoked
      const me2 = await request(app)
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${session2.accessToken}`);
      expect(me2.status).toBe(401);
      expect(me2.body.error.code).toBe('INVALID_SESSION');

      // Both refresh tokens are rejected
      const ref1 = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: session1.refreshToken
      });
      expect(ref1.status).toBe(401);

      const ref2 = await request(app).post('/api/v1/auth/refresh').send({
        refreshToken: session2.refreshToken
      });
      expect(ref2.status).toBe(401);
    });
  });
});
