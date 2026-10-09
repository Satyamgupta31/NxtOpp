import { AppError } from '../src/middleware/error';

type Challenge = {
  id: string;
  userId: string;
  email: string;
  purpose: string;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  maxAttempts: number;
  consumedAt: Date | null;
  invalidatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

const challenges: Challenge[] = [];

const authChallenge = {
  findFirst: jest.fn(),
  count: jest.fn(),
  updateMany: jest.fn(),
  create: jest.fn(),
  findUnique: jest.fn()
};

function configureAuthChallengeMock() {
  authChallenge.findFirst.mockImplementation(async ({ where, orderBy }: any) => challenges
    .filter((item) => item.userId === where.userId && item.purpose === where.purpose)
    .sort((a, b) => orderBy.createdAt === 'desc' ? b.createdAt.getTime() - a.createdAt.getTime() : 0)[0] ?? null);
  authChallenge.count.mockImplementation(async ({ where }: any) => challenges.filter((item) =>
    item.userId === where.userId && item.purpose === where.purpose && item.createdAt > where.createdAt.gt
  ).length);
  authChallenge.updateMany.mockImplementation(async ({ where, data }: any) => {
    const matches = challenges.filter((item) => {
      if (where.id && item.id !== where.id) return false;
      if (where.userId && item.userId !== where.userId) return false;
      if (where.purpose && item.purpose !== where.purpose) return false;
      if (where.consumedAt === null && item.consumedAt !== null) return false;
      if (where.invalidatedAt === null && item.invalidatedAt !== null) return false;
      if (where.expiresAt?.gt && item.expiresAt <= where.expiresAt.gt) return false;
      if (where.attempts?.lt !== undefined && item.attempts >= where.attempts.lt) return false;
      if (where.codeHash && item.codeHash !== where.codeHash) return false;
      return true;
    });
    for (const item of matches) {
      if (data.invalidatedAt) item.invalidatedAt = data.invalidatedAt;
      if (data.consumedAt) item.consumedAt = data.consumedAt;
      if (data.attempts?.increment) item.attempts += data.attempts.increment;
    }
    return { count: matches.length };
  });
  authChallenge.create.mockImplementation(async ({ data }: any) => {
    const item = { ...data, consumedAt: null, invalidatedAt: null, attempts: data.attempts ?? 0 } as Challenge;
    challenges.push(item);
    return item;
  });
  authChallenge.findUnique.mockImplementation(async ({ where }: any) => challenges.find((item) => item.id === where.id) ?? null);
}

jest.mock('../src/lib/prisma', () => ({
  prisma: {
    authChallenge,
    $transaction: async (callback: (tx: any) => Promise<unknown>) => callback({ authChallenge })
  }
}));

import {
  AuthChallengePurpose,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OtpChallengeService,
  generateOtpCode,
  hashOtp
} from '../src/modules/auth/otp.service';
import { getEmailDeliveryProvider } from '../src/modules/auth/email-delivery';

const baseTime = new Date('2026-01-01T00:00:00.000Z');

function expectAppError(action: Promise<unknown>, code: string) {
  return expect(action).rejects.toMatchObject({ code });
}

describe('OtpChallengeService', () => {
  beforeEach(() => {
    challenges.length = 0;
    jest.clearAllMocks();
    configureAuthChallengeMock();
  });

  it('generates six-digit codes and stores only a protected hash', async () => {
    const code = generateOtpCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(hashOtp('challenge-1', code)).toHaveLength(64);

    const issued = await OtpChallengeService.issue({
      userId: 'user-1', email: 'Student@Example.com', purpose: AuthChallengePurpose.EMAIL_VERIFICATION, now: baseTime
    });

    expect(issued.code).toMatch(/^\d{6}$/);
    expect(challenges[0].email).toBe('student@example.com');
    expect(challenges[0].codeHash).not.toBe(issued.code);
    expect(challenges[0].codeHash).toHaveLength(64);
  });

  it('verifies the correct code and rejects an incorrect code', async () => {
    const issued = await OtpChallengeService.issue({ userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.EMAIL_VERIFICATION, now: baseTime });
    await expectAppError(OtpChallengeService.verify(issued.challengeId, '000000', AuthChallengePurpose.EMAIL_VERIFICATION, baseTime), 'OTP_INVALID');
    await expect(OtpChallengeService.verify(issued.challengeId, issued.code, AuthChallengePurpose.EMAIL_VERIFICATION, baseTime)).resolves.toMatchObject({ userId: 'user-1' });
  });

  it('enforces expiry and maximum attempts', async () => {
    const expired = await OtpChallengeService.issue({ userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.EMAIL_VERIFICATION, now: baseTime });
    await expectAppError(OtpChallengeService.verify(expired.challengeId, expired.code, AuthChallengePurpose.EMAIL_VERIFICATION, new Date(expired.expiresAt.getTime() + 1)), 'OTP_EXPIRED');

    const limited = await OtpChallengeService.issue({ userId: 'user-2', email: 'b@example.com', purpose: AuthChallengePurpose.EMAIL_VERIFICATION, now: new Date(baseTime.getTime() + OTP_RESEND_COOLDOWN_MS + 1) });
    for (let attempt = 0; attempt < OTP_MAX_ATTEMPTS; attempt += 1) {
      await expectAppError(OtpChallengeService.verify(limited.challengeId, '000000', AuthChallengePurpose.EMAIL_VERIFICATION, baseTime), 'OTP_INVALID');
    }
    await expectAppError(OtpChallengeService.verify(limited.challengeId, '000000', AuthChallengePurpose.EMAIL_VERIFICATION, baseTime), 'OTP_ATTEMPTS_EXCEEDED');
  });

  it('invalidates prior codes on resend and enforces the cooldown', async () => {
    const first = await OtpChallengeService.issue({ userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.PASSWORD_RESET, now: baseTime });
    await expectAppError(OtpChallengeService.issue({ userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.PASSWORD_RESET, now: new Date(baseTime.getTime() + 1) }), 'OTP_RATE_LIMITED');
    const second = await OtpChallengeService.issue({ userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.PASSWORD_RESET, now: new Date(baseTime.getTime() + OTP_RESEND_COOLDOWN_MS + 1) });
    await expectAppError(OtpChallengeService.verify(first.challengeId, first.code, AuthChallengePurpose.PASSWORD_RESET, new Date(baseTime.getTime() + OTP_RESEND_COOLDOWN_MS + 1)), 'OTP_INVALID');
    await expect(OtpChallengeService.verify(second.challengeId, second.code, AuthChallengePurpose.PASSWORD_RESET, new Date(baseTime.getTime() + OTP_RESEND_COOLDOWN_MS + 1))).resolves.toBeDefined();
  });

  it('limits the number of issued codes in an hour', async () => {
    for (let index = 0; index < 5; index += 1) {
      await OtpChallengeService.issue({
        userId: 'user-1',
        email: 'a@example.com',
        purpose: AuthChallengePurpose.EMAIL_VERIFICATION,
        now: new Date(baseTime.getTime() + index * (OTP_RESEND_COOLDOWN_MS + 1))
      });
    }
    await expectAppError(OtpChallengeService.issue({
      userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.EMAIL_VERIFICATION,
      now: new Date(baseTime.getTime() + 5 * (OTP_RESEND_COOLDOWN_MS + 1))
    }), 'OTP_RATE_LIMITED');
  });

  it('keeps email verification and password reset purposes separate', async () => {
    const verification = await OtpChallengeService.issue({ userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.EMAIL_VERIFICATION, now: baseTime });
    const reset = await OtpChallengeService.issue({ userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.PASSWORD_RESET, now: baseTime });
    await expectAppError(OtpChallengeService.verify(verification.challengeId, verification.code, AuthChallengePurpose.PASSWORD_RESET, baseTime), 'OTP_INVALID');
    await expect(OtpChallengeService.verify(reset.challengeId, reset.code, AuthChallengePurpose.PASSWORD_RESET, baseTime)).resolves.toBeDefined();
  });

  it('allows at most one concurrent successful consumption', async () => {
    const issued = await OtpChallengeService.issue({ userId: 'user-1', email: 'a@example.com', purpose: AuthChallengePurpose.EMAIL_VERIFICATION, now: baseTime });
    const results = await Promise.allSettled([
      OtpChallengeService.verify(issued.challengeId, issued.code, AuthChallengePurpose.EMAIL_VERIFICATION, baseTime),
      OtpChallengeService.verify(issued.challengeId, issued.code, AuthChallengePurpose.EMAIL_VERIFICATION, baseTime)
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
  });

  it('fails closed when no email provider is configured', async () => {
    await expectAppError(getEmailDeliveryProvider().sendOtp({
      recipient: 'student@example.com', purpose: 'EMAIL_VERIFICATION', code: '123456', expiresAt: baseTime
    }), 'EMAIL_DELIVERY_NOT_CONFIGURED');
  });
});
