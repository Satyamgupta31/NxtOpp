import { createHash, randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../../lib/prisma';
import { signAccessToken, signRefreshToken, verifyRefreshToken, TokenPayload } from '../../lib/jwt';
import { AppError } from '../../middleware/error';

type SessionUser = Pick<TokenPayload, 'userId' | 'email' | 'role'>;

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function getExpiry(token: string): Date {
  const decoded = jwt.decode(token);
  if (!decoded || typeof decoded === 'string' || !decoded.exp) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token expired or invalid');
  }

  return new Date(decoded.exp * 1000);
}

export class SessionService {
  static async create(user: SessionUser) {
    const sessionId = randomUUID();
    const payload = { ...user, sessionId };
    const refreshToken = signRefreshToken(payload);

    await prisma.authSession.create({
      data: {
        id: sessionId,
        userId: user.userId,
        refreshTokenHash: hashRefreshToken(refreshToken),
        expiresAt: getExpiry(refreshToken)
      }
    });

    return {
      accessToken: signAccessToken(payload),
      refreshToken
    };
  }

  static async rotate(refreshToken: string) {
    let payload: TokenPayload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token expired or invalid');
    }

    if (!payload.sessionId) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token expired or invalid');
    }

    const now = new Date();
    const session = await prisma.authSession.findUnique({ where: { id: payload.sessionId } });
    const tokenHash = hashRefreshToken(refreshToken);

    if (
      !session ||
      session.userId !== payload.userId ||
      session.revokedAt ||
      session.expiresAt <= now ||
      session.refreshTokenHash !== tokenHash
    ) {
      await this.revokeAll(payload.userId);
      throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Session is no longer valid. Please login again.');
    }

    const nextPayload: TokenPayload = {
      userId: payload.userId,
      email: payload.email,
      role: payload.role,
      sessionId: session.id
    };
    const nextRefreshToken = signRefreshToken(nextPayload);
    const updated = await prisma.authSession.updateMany({
      where: {
        id: session.id,
        userId: payload.userId,
        refreshTokenHash: tokenHash,
        revokedAt: null,
        expiresAt: { gt: now }
      },
      data: {
        refreshTokenHash: hashRefreshToken(nextRefreshToken),
        expiresAt: getExpiry(nextRefreshToken),
        lastUsedAt: now
      }
    });

    if (updated.count !== 1) {
      await this.revokeAll(payload.userId);
      throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Session is no longer valid. Please login again.');
    }

    return {
      payload: nextPayload,
      accessToken: signAccessToken(nextPayload),
      refreshToken: nextRefreshToken
    };
  }

  static async revokeCurrent(refreshToken: string): Promise<void> {
    try {
      const payload = verifyRefreshToken(refreshToken);
      if (!payload.sessionId) return;

      await prisma.authSession.updateMany({
        where: {
          id: payload.sessionId,
          userId: payload.userId,
          refreshTokenHash: hashRefreshToken(refreshToken),
          revokedAt: null
        },
        data: { revokedAt: new Date() }
      });
    } catch {
      // Logout is intentionally idempotent and never exposes token details.
    }
  }

  static async revokeAll(userId: string): Promise<void> {
    await prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
  }

  static async isActive(sessionId: string, userId: string): Promise<boolean> {
    const session = await prisma.authSession.findFirst({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() }
      },
      select: { id: true }
    });

    return Boolean(session);
  }

  static async cleanupExpired(userId?: string): Promise<void> {
    await prisma.authSession.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
        ...(userId ? { userId } : {})
      }
    });
  }
}
