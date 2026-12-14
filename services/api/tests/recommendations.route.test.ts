import request from 'supertest';
import { UserRole, UserStatus } from '@nxtopp/shared';

const mockUserFindUnique = jest.fn();
const mockGetPersonalizedFeed = jest.fn();
const mockIsActive = jest.fn();

jest.mock('../src/lib/prisma', () => ({
  prisma: { user: { findUnique: mockUserFindUnique } }
}));

jest.mock('../src/modules/recommendations/recommendations.service', () => ({
  RecommendationsService: { getPersonalizedFeed: mockGetPersonalizedFeed }
}));

jest.mock('../src/modules/auth/session.service', () => ({
  SessionService: { isActive: mockIsActive }
}));

import { createApp } from '../src/app';
import { signAccessToken } from '../src/lib/jwt';

describe('Recommendations HTTP contract', () => {
  const app = createApp();
  const user = {
    id: 'student-1',
    email: 'student@example.com',
    name: 'Student One',
    role: UserRole.USER,
    status: UserStatus.ACTIVE
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUserFindUnique.mockResolvedValue(user);
    mockIsActive.mockResolvedValue(true);
    mockGetPersonalizedFeed.mockResolvedValue({
      success: true,
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, hasMore: false, isPersonalized: false }
    });
  });

  function authHeader(userId = user.id) {
    return `Bearer ${signAccessToken({
      userId,
      email: user.email,
      role: user.role,
      sessionId: `session-${userId}`
    })}`;
  }

  it('rejects unauthenticated recommendation requests', async () => {
    const response = await request(app).get('/api/v1/posts/recommendations');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
    expect(mockGetPersonalizedFeed).not.toHaveBeenCalled();
  });

  it('validates page and limit before invoking the service', async () => {
    const response = await request(app)
      .get('/api/v1/posts/recommendations?page=0&limit=51')
      .set('Authorization', authHeader());

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(mockGetPersonalizedFeed).not.toHaveBeenCalled();
  });

  it('passes the authenticated user id and parsed pagination to the service', async () => {
    const response = await request(app)
      .get('/api/v1/posts/recommendations?page=2&limit=5')
      .set('Authorization', authHeader());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0, hasMore: false, isPersonalized: false }
    });
    expect(mockGetPersonalizedFeed).toHaveBeenCalledWith('student-1', { page: 2, limit: 5 });
  });

  it('uses the user attached by authentication rather than a caller-supplied user id', async () => {
    await request(app)
      .get('/api/v1/posts/recommendations?userId=student-2')
      .set('Authorization', authHeader('student-1'));

    expect(mockGetPersonalizedFeed).toHaveBeenCalledWith('student-1', { page: 1, limit: 10 });
    expect(mockGetPersonalizedFeed).not.toHaveBeenCalledWith('student-2', expect.anything());
  });
});
