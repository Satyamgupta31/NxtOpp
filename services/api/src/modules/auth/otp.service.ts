import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../middleware/error';
import { env } from '../../config/env';

export enum AuthChallengePurpose {
  EMAIL_VERIFICATION = 'EMAIL_VERIFICATION',
  PASSWORD_RESET = 'PASSWORD_RESET'
}

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ISSUES_PER_HOUR = 5;

type OtpChallengeInput = {
  userId: string;
  email: string;
  purpose: AuthChallengePurpose;
  now?: Date;
};

type OtpChallengeResult = {
  challengeId: string;
  code: string;
  expiresAt: Date;
};

type OtpVerificationResult = {
  challengeId: string;
  userId: string;
  email: string;
  purpose: AuthChallengePurpose;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function invalidOtp(): never {
  throw new AppError(400, 'OTP_INVALID', 'The verification code is invalid or no longer available.');
}

function hashOtpForChallenge(challengeId: string, code: string): string {
  return createHmac('sha256', env.jwt.refreshSecret)
    .update(`${challengeId}:${code}`)
    .digest('hex');
}

function codesMatch(expectedHash: string, actualHash: string): boolean {
  const expected = Buffer.from(expectedHash, 'hex');
  const actual = Buffer.from(actualHash, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function generateOtpCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashOtp(challengeId: string, code: string): string {
  return hashOtpForChallenge(challengeId, code);
}

export class OtpChallengeService {
  static async issue(input: OtpChallengeInput): Promise<OtpChallengeResult> {
    const now = input.now ?? new Date();
    const email = normalizeEmail(input.email);

    if (!input.userId || !email) {
      throw new AppError(400, 'VALIDATION_ERROR', 'OTP challenge data is invalid.');
    }

    return prisma.$transaction(async (tx) => {
      const latest = await tx.authChallenge.findFirst({
        where: { userId: input.userId, purpose: input.purpose },
        orderBy: { createdAt: 'desc' }
      });

      if (latest && now.getTime() - latest.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
        throw new AppError(429, 'OTP_RATE_LIMITED', 'Please wait before requesting another code.');
      }

      const issuedRecently = await tx.authChallenge.count({
        where: {
          userId: input.userId,
          purpose: input.purpose,
          createdAt: { gt: new Date(now.getTime() - 60 * 60 * 1000) }
        }
      });

      if (issuedRecently >= OTP_MAX_ISSUES_PER_HOUR) {
        throw new AppError(429, 'OTP_RATE_LIMITED', 'Too many code requests. Please try again later.');
      }

      await tx.authChallenge.updateMany({
        where: {
          userId: input.userId,
          purpose: input.purpose,
          consumedAt: null,
          invalidatedAt: null
        },
        data: { invalidatedAt: now }
      });

      const challengeId = randomUUID();
      const code = generateOtpCode();
      const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

      await tx.authChallenge.create({
        data: {
          id: challengeId,
          userId: input.userId,
          email,
          purpose: input.purpose,
          codeHash: hashOtpForChallenge(challengeId, code),
          expiresAt,
          maxAttempts: OTP_MAX_ATTEMPTS,
          createdAt: now,
          updatedAt: now
        }
      });

      return { challengeId, code, expiresAt };
    });
  }

  static async verify(challengeId: string, code: string, purpose: AuthChallengePurpose, now = new Date()): Promise<OtpVerificationResult> {
    if (!challengeId || !/^\d{6}$/.test(code)) invalidOtp();

    const outcome = await prisma.$transaction(async (tx) => {
      const challenge = await tx.authChallenge.findUnique({ where: { id: challengeId } });

      if (!challenge || challenge.purpose !== purpose) return { kind: 'invalid' as const };
      if (challenge.consumedAt || challenge.invalidatedAt) return { kind: 'invalid' as const };
      if (challenge.expiresAt <= now) return { kind: 'expired' as const };
      if (challenge.attempts >= challenge.maxAttempts) return { kind: 'attempts' as const };

      const matches = codesMatch(challenge.codeHash, hashOtpForChallenge(challenge.id, code));
      if (!matches) {
        const updated = await tx.authChallenge.updateMany({
          where: { id: challenge.id, consumedAt: null, invalidatedAt: null, attempts: { lt: challenge.maxAttempts } },
          data: { attempts: { increment: 1 } }
        });
        return updated.count === 1 ? { kind: 'invalid' as const } : { kind: 'attempts' as const };
      }

      const consumed = await tx.authChallenge.updateMany({
        where: {
          id: challenge.id,
          purpose,
          consumedAt: null,
          invalidatedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: challenge.maxAttempts },
          codeHash: challenge.codeHash
        },
        data: { consumedAt: now }
      });

      if (consumed.count !== 1) return { kind: 'invalid' as const };
      return { kind: 'verified' as const, challenge };
    });

    if (outcome.kind === 'expired') throw new AppError(400, 'OTP_EXPIRED', 'The verification code has expired.');
    if (outcome.kind === 'attempts') throw new AppError(429, 'OTP_ATTEMPTS_EXCEEDED', 'Too many incorrect code attempts.');
    if (outcome.kind !== 'verified') invalidOtp();

    return {
      challengeId: outcome.challenge.id,
      userId: outcome.challenge.userId,
      email: outcome.challenge.email,
      purpose: outcome.challenge.purpose as AuthChallengePurpose
    };
  }
}
