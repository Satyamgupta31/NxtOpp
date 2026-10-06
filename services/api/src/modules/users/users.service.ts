import { prisma } from '../../lib/prisma';
import { logAuditEvent } from '../../lib/audit';
import { AppError } from '../../middleware/error';
import { UserRole, UserStatus, AuditAction, UserDto } from '@nxtopp/shared';

export class UsersService {
  static async getCurrentUser(userId: string): Promise<UserDto> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: {
          include: { institution: true }
        },
        _count: {
          select: {
            submissions: true,
            savedPosts: true,
            updateSuggestions: true
          }
        }
      }
    });

    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User profile not found');
    }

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

  static async updateProfile(userId: string, data: any): Promise<UserDto> {
    const { name, institutionId, degree, department, academicYear, location, skills, interests, careerInterests, bio, avatarUrl } = data;

    if (name) {
      await prisma.user.update({
        where: { id: userId },
        data: { name }
      });
    }

    const updatedProfile = await prisma.profile.upsert({
      where: { userId },
      create: {
        userId,
        institutionId: institutionId || null,
        degree: degree || null,
        department: department || null,
        academicYear: academicYear || null,
        location: location || null,
        skills: skills ? JSON.stringify(skills) : '[]',
        interests: interests ? JSON.stringify(interests) : '[]',
        careerInterests: careerInterests ? JSON.stringify(careerInterests) : '[]',
        bio: bio || null,
        avatarUrl: avatarUrl || null
      },
      update: {
        ...(institutionId !== undefined ? { institutionId: institutionId || null } : {}),
        ...(degree !== undefined ? { degree: degree || null } : {}),
        ...(department !== undefined ? { department: department || null } : {}),
        ...(academicYear !== undefined ? { academicYear: academicYear || null } : {}),
        ...(location !== undefined ? { location: location || null } : {}),
        ...(skills !== undefined ? { skills: JSON.stringify(skills) } : {}),
        ...(interests !== undefined ? { interests: JSON.stringify(interests) } : {}),
        ...(careerInterests !== undefined ? { careerInterests: JSON.stringify(careerInterests) } : {}),
        ...(bio !== undefined ? { bio: bio || null } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl || null } : {})
      },
      include: { institution: true }
    });

    await logAuditEvent({
      actorId: userId,
      action: AuditAction.USER_UPDATED_PROFILE,
      entityType: 'Profile',
      entityId: updatedProfile.id,
      metadata: { fields: Object.keys(data) }
    });

    return this.getCurrentUser(userId);
  }

  static async getSavedPosts(userId: string): Promise<any[]> {
    const saved = await prisma.savedPost.findMany({
      where: { userId },
      include: {
        post: {
          include: {
            category: true,
            verification: {
              include: {
                ambassador: {
                  select: { id: true, name: true, profile: { include: { institution: true } } }
                }
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return saved.map((s) => ({
      savedAt: s.createdAt.toISOString(),
      post: {
        ...s.post,
        tags: JSON.parse(s.post.tags || '[]'),
        createdAt: s.post.createdAt.toISOString(),
        updatedAt: s.post.updatedAt.toISOString(),
        deadline: s.post.deadline?.toISOString() || null,
        eventDate: s.post.eventDate?.toISOString() || null,
        publishedAt: s.post.publishedAt?.toISOString() || null,
        expiresAt: s.post.expiresAt?.toISOString() || null,
        isSaved: true
      }
    }));
  }

  static async getUserSubmissions(userId: string): Promise<any[]> {
    const submissions = await prisma.discoveryPost.findMany({
      where: { submittedById: userId },
      include: {
        category: true,
        verification: {
          include: {
            ambassador: {
              select: { id: true, name: true }
            }
          }
        },
        reviews: {
          include: {
            reviewer: {
              select: { id: true, name: true, role: true }
            }
          },
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return submissions.map((p) => ({
      ...p,
      tags: JSON.parse(p.tags || '[]'),
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      deadline: p.deadline?.toISOString() || null,
      eventDate: p.eventDate?.toISOString() || null,
      publishedAt: p.publishedAt?.toISOString() || null,
      expiresAt: p.expiresAt?.toISOString() || null,
      verification: p.verification
        ? {
            ...p.verification,
            checklist: p.verification.checklist ? JSON.parse(p.verification.checklist) : null,
            verifiedAt: p.verification.verifiedAt.toISOString(),
            lastCheckedAt: p.verification.lastCheckedAt.toISOString()
          }
        : null
    }));
  }

  static async applyForAmbassador(userId: string, reason: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    if (user.role === UserRole.AMBASSADOR || user.role === UserRole.ADMIN) {
      throw new AppError(400, 'ALREADY_AUTHORIZED', 'You are already an Ambassador or Admin');
    }

    await prisma.user.update({
      where: { id: userId },
      data: { status: UserStatus.PENDING_AMBASSADOR }
    });

    await logAuditEvent({
      actorId: userId,
      action: 'USER_APPLIED_AMBASSADOR',
      entityType: 'User',
      entityId: userId,
      metadata: { reason }
    });
  }

  static getUserById = UsersService.getCurrentUser;
  static applyAmbassador = UsersService.applyForAmbassador;
}
