import { UserRole } from '@nxtopp/shared';

const mockAuthSession = {
  create: jest.fn(),
  findUnique: jest.fn(),
  updateMany: jest.fn(),
  findFirst: jest.fn(),
  deleteMany: jest.fn()
};

let mockRefreshPayload: any;
let mockRefreshCounter = 0;

jest.mock('../src/lib/prisma', () => ({ prisma: { authSession: mockAuthSession } }));
jest.mock('../src/lib/jwt', () => ({
  signAccessToken: jest.fn((payload) => `access-${payload.sessionId}`),
  signRefreshToken: jest.fn((payload) => `refresh-${payload.sessionId}-${++mockRefreshCounter}`),
  verifyRefreshToken: jest.fn(() => mockRefreshPayload)
}));
jest.mock('jsonwebtoken', () => ({
  __esModule: true,
  default: { decode: jest.fn(() => ({ exp: Math.floor(Date.now() / 1000) + 3600 })) }
}));

import { hashRefreshToken, SessionService } from '../src/modules/auth/session.service';

const user = { userId: 'user-1', email: 'user@example.com', role: UserRole.USER };

describe('SessionService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRefreshCounter = 0;
    mockRefreshPayload = { ...user, sessionId: 'session-1' };
    const jwtModule = jest.requireMock('../src/lib/jwt');
    jwtModule.signAccessToken.mockImplementation((payload: any) => `access-${payload.sessionId}`);
    jwtModule.signRefreshToken.mockImplementation((payload: any) => `refresh-${payload.sessionId}-${++mockRefreshCounter}`);
    jwtModule.verifyRefreshToken.mockImplementation(() => mockRefreshPayload);
    const jsonwebtoken = jest.requireMock('jsonwebtoken').default;
    jsonwebtoken.decode.mockImplementation(() => ({ exp: Math.floor(Date.now() / 1000) + 3600 }));
  });

  it('creates a session with only a refresh-token hash', async () => {
    const result = await SessionService.create(user);

    expect(result.accessToken).toMatch(/^access-/);
    expect(mockAuthSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: user.userId,
          refreshTokenHash: hashRefreshToken(result.refreshToken)
        })
      })
    );
    expect(mockAuthSession.create.mock.calls[0][0].data.refreshTokenHash).not.toBe(result.refreshToken);
  });

  it('rotates an active refresh token', async () => {
    const currentToken = 'refresh-session-1-current';
    mockAuthSession.findUnique.mockResolvedValue({
      id: 'session-1',
      userId: user.userId,
      refreshTokenHash: hashRefreshToken(currentToken),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null
    });
    mockAuthSession.updateMany.mockResolvedValue({ count: 1 });

    const result = await SessionService.rotate(currentToken);

    expect(result.refreshToken).not.toBe(currentToken);
    expect(mockAuthSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ lastUsedAt: expect.any(Date) }) })
    );
  });

  it('revokes all active sessions when a rotated token is reused', async () => {
    mockAuthSession.findUnique.mockResolvedValue({
      id: 'session-1',
      userId: user.userId,
      refreshTokenHash: hashRefreshToken('newer-token'),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null
    });
    mockAuthSession.updateMany.mockResolvedValue({ count: 1 });

    await expect(SessionService.rotate('old-token')).rejects.toMatchObject({ code: 'REFRESH_TOKEN_REUSED' });
    expect(mockAuthSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: user.userId, revokedAt: null } })
    );
  });

  it('rejects an expired session and revokes active sessions', async () => {
    mockAuthSession.findUnique.mockResolvedValue({
      id: 'session-1',
      userId: user.userId,
      refreshTokenHash: hashRefreshToken('refresh-session-1-1'),
      expiresAt: new Date(Date.now() - 60_000),
      revokedAt: null
    });
    mockAuthSession.updateMany.mockResolvedValue({ count: 1 });

    await expect(SessionService.rotate('refresh-session-1-1')).rejects.toMatchObject({ code: 'REFRESH_TOKEN_REUSED' });
    expect(mockAuthSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: user.userId, revokedAt: null } })
    );
  });

  it('revokes the current session on logout', async () => {
    await SessionService.revokeCurrent('refresh-session-1-1');

    expect(mockAuthSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { revokedAt: expect.any(Date) } })
    );
  });
});
