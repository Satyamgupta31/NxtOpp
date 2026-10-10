const prisma = {
  authIdentity: {
    findUnique: jest.fn(),
    create: jest.fn(),
    upsert: jest.fn()
  },
  user: {
    findUnique: jest.fn(),
    create: jest.fn()
  }
};

jest.mock('../src/lib/prisma', () => ({ prisma }));
jest.mock('../src/modules/auth/session.service', () => ({
  SessionService: { create: jest.fn() }
}));
jest.mock('../src/lib/audit', () => ({ logAuditEvent: jest.fn() }));

import { AuthService } from '../src/modules/auth/auth.service';
import { SessionService } from '../src/modules/auth/session.service';
import { AppError } from '../src/middleware/error';

const user = {
  id: 'user-1', name: 'Existing Student', email: 'student@example.com', role: 'USER', status: 'ACTIVE',
  createdAt: new Date(), updatedAt: new Date(), profile: null
};

beforeEach(() => {
  jest.clearAllMocks();
  (SessionService.create as jest.Mock).mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' });
});

describe('provider identity account rules', () => {
  it('issues the normal session when a provider subject is already linked', async () => {
    prisma.authIdentity.findUnique.mockResolvedValue({ userId: user.id });
    prisma.user.findUnique.mockResolvedValue(user);

    const result = await AuthService.authenticateIdentity({
      provider: 'GOOGLE', issuer: 'https://accounts.google.com', subject: 'stable-sub', email: user.email
    });

    expect(SessionService.create).toHaveBeenCalledWith({ userId: user.id, email: user.email, role: 'USER' });
    expect(result.accessToken).toBe('access');
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('does not silently link a new provider subject to an email account', async () => {
    prisma.authIdentity.findUnique.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(user);

    await expect(AuthService.authenticateIdentity({
      provider: 'GOOGLE', issuer: 'https://accounts.google.com', subject: 'new-sub', email: user.email
    })).rejects.toMatchObject({ code: 'ACCOUNT_LINK_REQUIRED', statusCode: 409 } satisfies Partial<AppError>);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejects linking a provider subject owned by another account', async () => {
    prisma.authIdentity.findUnique.mockResolvedValue({ userId: 'other-user' });

    await expect(AuthService.linkIdentity('user-1', {
      provider: 'GOOGLE', issuer: 'https://accounts.google.com', subject: 'already-linked', email: 'other@example.com'
    })).rejects.toMatchObject({ code: 'PROVIDER_ALREADY_LINKED', statusCode: 409 } satisfies Partial<AppError>);
    expect(prisma.authIdentity.upsert).not.toHaveBeenCalled();
  });
});
