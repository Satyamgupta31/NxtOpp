import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../lib/jwt';
import { logAuditEvent } from '../../lib/audit';
import { AppError } from '../../middleware/error';
import { UserRole, UserStatus, AuditAction, AuthResponse, UserDto } from '@nxtopp/shared';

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
  static async register(data: { name: string; email: string; password: string; role?: UserRole }): Promise<AuthResponse> {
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

    const tokenPayload = { userId: user.id, email: user.email, role: user.role as UserRole };
    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken
    };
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

    const tokenPayload = { userId: user.id, email: user.email, role: user.role as UserRole };
    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken
    };
  }

  static async refreshToken(refreshTokenString: string): Promise<AuthResponse> {
    try {
      const decoded = verifyRefreshToken(refreshTokenString);
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        include: {
          profile: {
            include: { institution: true }
          }
        }
      });

      if (!user || user.status === UserStatus.SUSPENDED) {
        throw new AppError(401, 'UNAUTHORIZED', 'Invalid session. Please login again.');
      }

      const tokenPayload = { userId: user.id, email: user.email, role: user.role as UserRole };
      const newAccessToken = signAccessToken(tokenPayload);
      const newRefreshToken = signRefreshToken(tokenPayload);

      return {
        user: sanitizeUser(user),
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      };
    } catch {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token expired or invalid');
    }
  }
}
