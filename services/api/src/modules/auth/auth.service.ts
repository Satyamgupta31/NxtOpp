import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { prisma } from '../../lib/prisma';
import { logAuditEvent } from '../../lib/audit';
import { AppError } from '../../middleware/error';
import { UserRole, UserStatus, AuditAction, AuthResponse, UserDto } from '@nxtopp/shared';
import { SessionService } from './session.service';
import { AuthChallengePurpose, OtpChallengeService } from './otp.service';
import { getEmailDeliveryProvider } from './email-delivery';
import { env } from '../../config/env';

function sanitizeUser(user: any): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
    status: user.status as UserStatus,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    profile: user.profile
      ? {
          id: user.profile.id,
          userId: user.profile.userId,
          institutionId: user.profile.institutionId,
          institution: user.profile.institution
            ? {
                id: user.profile.institution.id,
                name: user.profile.institution.name,
                domain: user.profile.institution.domain,
                location: user.profile.institution.location,
                status: user.profile.institution.status,
                createdAt: user.profile.institution.createdAt.toISOString()
              }
            : null,
          degree: user.profile.degree,
          department: user.profile.department,
          academicYear: user.profile.academicYear,
          location: user.profile.location,
          skills: JSON.parse(user.profile.skills || '[]'),
          interests: JSON.parse(user.profile.interests || '[]'),
          careerInterests: JSON.parse(user.profile.careerInterests || '[]'),
          bio: user.profile.bio,
          avatarUrl: user.profile.avatarUrl
        }
      : null
  };
}

export class AuthService {
  static async register(data: { name: string; email: string; password: string; confirmPassword?: string; role?: UserRole }) {
    const existing = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() }
    });

    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'A user with this email address already exists');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const requestedRole = data.role === UserRole.AMBASSADOR ? UserRole.USER : UserRole.USER;
    const initialStatus = data.role === UserRole.AMBASSADOR ? UserStatus.PENDING_AMBASSADOR : UserStatus.ACTIVE;

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email.toLowerCase(),
        passwordHash,
        emailVerifiedAt: env.auth.otpEnabled && env.email.deliveryEnabled ? null : new Date(),
        role: requestedRole,
        status: initialStatus,
        profile: {
          create: {
            skills: '[]',
            interests: '[]',
            careerInterests: '[]'
          }
        }
      },
      include: {
        profile: {
          include: { institution: true }
        }
      }
    });

    await logAuditEvent({
      actorId: user.id,
      action: AuditAction.USER_REGISTERED,
      entityType: 'User',
      entityId: user.id,
      metadata: { email: user.email, name: user.name, initialStatus }
    });

    if (!env.auth.otpEnabled || !env.email.deliveryEnabled) {
      const session = await SessionService.create({ userId: user.id, email: user.email, role: user.role as UserRole });
      return { user: sanitizeUser(user), ...session };
    }

    const challenge = await OtpChallengeService.issue({
      userId: user.id,
      email: user.email,
      purpose: AuthChallengePurpose.EMAIL_VERIFICATION
    });
    await getEmailDeliveryProvider().sendOtp({
      recipient: user.email,
      purpose: AuthChallengePurpose.EMAIL_VERIFICATION,
      code: challenge.code,
      expiresAt: challenge.expiresAt
    });

    return { verificationRequired: true, challengeId: challenge.challengeId, expiresAt: challenge.expiresAt.toISOString() };
  }

  static async login(data: { email: string; password: string }): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() },
      include: {
        profile: {
          include: { institution: true }
        }
      }
    });

    if (!user) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(data.password, user.passwordHash);
    if (!isMatch) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended. Please contact support.');
    }

    if (env.auth.otpEnabled && env.email.deliveryEnabled && !user.emailVerifiedAt) {
      throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email address before signing in.');
    }

    await SessionService.cleanupExpired(user.id);
    const session = await SessionService.create({
      userId: user.id,
      email: user.email,
      role: user.role as UserRole
    });

    return {
      user: sanitizeUser(user),
      ...session
    };
  }

  static async refreshToken(refreshTokenString: string): Promise<AuthResponse> {
    try {
      const session = await SessionService.rotate(refreshTokenString);
      const user = await prisma.user.findUnique({
        where: { id: session.payload.userId },
        include: {
          profile: {
            include: { institution: true }
          }
        }
      });

      if (!user || user.status === UserStatus.SUSPENDED) {
        await SessionService.revokeAll(session.payload.userId);
        throw new AppError(401, 'UNAUTHORIZED', 'Invalid session. Please login again.');
      }

      return {
        user: sanitizeUser(user),
        accessToken: session.accessToken,
        refreshToken: session.refreshToken
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token expired or invalid');
    }
  }

  static async logout(refreshTokenString: string): Promise<void> {
    await SessionService.revokeCurrent(refreshTokenString);
  }

  static async logoutAll(userId: string): Promise<void> {
    await SessionService.revokeAll(userId);
  }

  static async verifyEmail(challengeId: string, code: string): Promise<AuthResponse> {
    const verified = await OtpChallengeService.verify(challengeId, code, AuthChallengePurpose.EMAIL_VERIFICATION);
    const user = await prisma.user.update({
      where: { id: verified.userId },
      data: { emailVerifiedAt: new Date() },
      include: { profile: { include: { institution: true } } }
    });
    const session = await SessionService.create({ userId: user.id, email: user.email, role: user.role as UserRole });
    return { user: sanitizeUser(user), ...session };
  }

  static async resendVerification(challengeId: string) {
    if (!env.email.deliveryEnabled) return { sent: true };
    const existing = await prisma.authChallenge.findUnique({ where: { id: challengeId } });
    if (!existing || existing.purpose !== AuthChallengePurpose.EMAIL_VERIFICATION) {
      throw new AppError(400, 'OTP_INVALID', 'The verification request is invalid or no longer available.');
    }
    const user = await prisma.user.findUnique({ where: { id: existing.userId } });
    if (!user || user.emailVerifiedAt) return { sent: true };
    const challenge = await OtpChallengeService.issue({ userId: user.id, email: user.email, purpose: AuthChallengePurpose.EMAIL_VERIFICATION });
    await getEmailDeliveryProvider().sendOtp({ recipient: user.email, purpose: AuthChallengePurpose.EMAIL_VERIFICATION, code: challenge.code, expiresAt: challenge.expiresAt });
    return { sent: true, challengeId: challenge.challengeId, expiresAt: challenge.expiresAt.toISOString() };
  }

  static async requestPasswordReset(email: string) {
    if (!env.email.deliveryEnabled) return { sent: true };
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user) return { sent: true };
    const challenge = await OtpChallengeService.issue({ userId: user.id, email: user.email, purpose: AuthChallengePurpose.PASSWORD_RESET });
    await getEmailDeliveryProvider().sendOtp({ recipient: user.email, purpose: AuthChallengePurpose.PASSWORD_RESET, code: challenge.code, expiresAt: challenge.expiresAt });
    return { sent: true, challengeId: challenge.challengeId, expiresAt: challenge.expiresAt.toISOString() };
  }

  static async resetPassword(challengeId: string, code: string, password: string): Promise<void> {
    const verified = await OtpChallengeService.verify(challengeId, code, AuthChallengePurpose.PASSWORD_RESET);
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.update({ where: { id: verified.userId }, data: { passwordHash } });
    await SessionService.revokeAll(verified.userId);
  }

  static async authenticateIdentity(input: { provider: string; issuer: string; subject: string; email?: string | null; name?: string | null }): Promise<AuthResponse> {
    const identity = await prisma.authIdentity.findUnique({ where: { provider_issuer_subject: { provider: input.provider, issuer: input.issuer, subject: input.subject } } });
    let userId = identity?.userId;
    if (!userId) {
      if (input.email) {
        const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
        if (existing) throw new AppError(409, 'ACCOUNT_LINK_REQUIRED', 'An account already exists with this email. Sign in first, then link this provider.');
      }
      const user = await prisma.user.create({
        data: {
          name: input.name?.trim() || `${input.provider} student`,
          email: input.email?.toLowerCase() || `${input.provider}-${randomUUID()}@users.nxtopp.invalid`,
          passwordHash: await bcrypt.hash(randomUUID(), 12),
          emailVerifiedAt: input.email ? new Date() : null,
          profile: { create: { skills: '[]', interests: '[]', careerInterests: '[]' } }
        },
        include: { profile: { include: { institution: true } } }
      });
      userId = user.id;
      await prisma.authIdentity.create({ data: { userId, provider: input.provider, issuer: input.issuer, subject: input.subject, email: input.email || null } });
      const session = await SessionService.create({ userId, email: user.email, role: user.role as UserRole });
      return { user: sanitizeUser(user), ...session };
    }
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { profile: { include: { institution: true } } } });
    if (!user || user.status === UserStatus.SUSPENDED) throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account cannot sign in.');
    const session = await SessionService.create({ userId: user.id, email: user.email, role: user.role as UserRole });
    return { user: sanitizeUser(user), ...session };
  }

  static async linkIdentity(userId: string, input: { provider: string; issuer: string; subject: string; email?: string | null }) {
    const existing = await prisma.authIdentity.findUnique({ where: { provider_issuer_subject: { provider: input.provider, issuer: input.issuer, subject: input.subject } } });
    if (existing && existing.userId !== userId) throw new AppError(409, 'PROVIDER_ALREADY_LINKED', 'This provider account is linked to another NxtOpp account.');
    await prisma.authIdentity.upsert({ where: { userId_provider: { userId, provider: input.provider } }, create: { userId, provider: input.provider, issuer: input.issuer, subject: input.subject, email: input.email || null }, update: { issuer: input.issuer, subject: input.subject, email: input.email || null } });
    return { linked: true };
  }

  static async listIdentities(userId: string) {
    return prisma.authIdentity.findMany({ where: { userId }, select: { provider: true, email: true, createdAt: true } });
  }

  static async unlinkIdentity(userId: string, provider: string) {
    const count = await prisma.authIdentity.count({ where: { userId } });
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found.');
    if (count <= 1) throw new AppError(400, 'LAST_AUTH_METHOD', 'You must keep at least one sign-in method.');
    await prisma.authIdentity.deleteMany({ where: { userId, provider } });
    return { unlinked: true };
  }
}
