import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma';
import { logAuditEvent } from '../../lib/audit';
import { createNotification } from '../../lib/notifications';
import { AppError } from '../../middleware/error';
import { SessionService } from '../auth/session.service';
import { RbacService } from '../rbac/rbac.service';
import { PostsService } from '../posts/posts.service';
import {
  UserRole,
  UserStatus,
  PostStatus,
  PostType,
  PostMode,
  AuditAction,
  NotificationType,
  ReportStatus,
  AppPermission,
  SYSTEM_ROLE_NAMES,
  OpportunitySummaryDto,
  CreateAdminPostInput,
  UpdateAdminPostInput,
  UserSummaryDto,
  AdminUserDetailDto,
  UserDependencyCheckDto,
  CreateAdminUserInput,
  AdminUpdateUserProfileInput
} from '@nxtopp/shared';

export class AdminService {
  static async getDashboardStats(): Promise<any> {
    const [
      totalUsers,
      activeUsers,
      pendingSubmissions,
      verifiedPosts,
      rejectedSubmissions,
      pendingReports,
      activeAmbassadors,
      totalInstitutions,
      totalCategories
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.PENDING_REVIEW } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.APPROVED } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.REJECTED } }),
      prisma.report.count({ where: { status: ReportStatus.PENDING } }),
      prisma.user.count({ where: { role: UserRole.AMBASSADOR } }),
      prisma.institution.count(),
      prisma.category.count()
    ]);

    return {
      totalUsers,
      activeUsers,
      pendingSubmissions,
      verifiedPosts,
      rejectedSubmissions,
      pendingReports,
      activeAmbassadors,
      totalInstitutions,
      totalCategories
    };
  }

  static async getUsersSummary(): Promise<UserSummaryDto> {
    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      pendingAmbassadors,
      pendingInvitations,
      students,
      ambassadors,
      admins,
      superAdmins
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
      prisma.user.count({ where: { status: UserStatus.SUSPENDED } }),
      prisma.user.count({ where: { status: UserStatus.PENDING_AMBASSADOR } }),
      prisma.staffInvitation.count({ where: { status: 'PENDING' } }),
      prisma.user.count({ where: { role: UserRole.USER } }),
      prisma.user.count({ where: { role: UserRole.AMBASSADOR } }),
      prisma.user.count({ where: { role: UserRole.ADMIN } }),
      prisma.user.count({
        where: {
          OR: [
            { isSuperAdmin: true },
            { role: UserRole.SUPER_ADMIN },
            { roleAssignments: { some: { role: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN, isActive: true } } } }
          ]
        }
      })
    ]);

    return {
      totalUsers,
      activeUsers,
      suspendedUsers,
      pendingAmbassadors,
      pendingInvitations,
      roles: {
        students,
        ambassadors,
        admins,
        superAdmins
      }
    };
  }

  static async getUsers(query: any): Promise<any> {
    const page = Math.max(1, parseInt(query.page as any) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit as any) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.role) {
      if (query.role === UserRole.SUPER_ADMIN) {
        where.OR = [
          { role: UserRole.SUPER_ADMIN },
          { isSuperAdmin: true },
          { roleAssignments: { some: { role: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN, isActive: true } } } }
        ];
      } else {
        where.role = query.role;
      }
    }
    if (query.status) where.status = query.status;
    if (query.institutionId) {
      where.profile = { institutionId: query.institutionId };
    }
    if (query.search) {
      const searchConditions = [
        { name: { contains: query.search } },
        { email: { contains: query.search } }
      ];
      if (where.OR) {
        where.AND = [
          { OR: where.OR },
          { OR: searchConditions }
        ];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    const allowedSortFields = ['createdAt', 'updatedAt', 'name', 'email', 'role', 'status'];
    const sortBy = allowedSortFields.includes(query.sortBy) ? query.sortBy : 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }],
        include: {
          profile: { include: { institution: true } },
          roleAssignments: {
            include: { role: true }
          },
          _count: {
            select: {
              submissions: true,
              verifications: true,
              savedPosts: true,
              reports: true
            }
          }
        }
      })
    ]);

    return {
      users: users.map((u) => {
        const isSuperAdmin = Boolean(u.isSuperAdmin) || u.roleAssignments.some(
          (ra) => ra.role?.isActive && ra.role?.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN
        );
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          emailVerifiedAt: u.emailVerifiedAt ? u.emailVerifiedAt.toISOString() : null,
          role: u.role,
          status: u.status,
          isSuperAdmin,
          createdAt: u.createdAt.toISOString(),
          updatedAt: u.updatedAt.toISOString(),
          institution: u.profile?.institution?.name || null,
          degree: u.profile?.degree || null,
          roles: u.roleAssignments.map((ra) => ({
            id: ra.role.id,
            name: ra.role.name,
            displayName: ra.role.displayName
          })),
          counts: u._count
        };
      }),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }

  static async getUserById(userId: string): Promise<AdminUserDetailDto> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: {
          include: { institution: true }
        },
        roleAssignments: {
          include: {
            role: true,
            assignedBy: { select: { id: true, name: true, email: true } }
          }
        },
        directPermissions: {
          include: {
            grantedBy: { select: { id: true, name: true, email: true } }
          }
        },
        _count: {
          select: {
            submissions: true,
            verifications: true,
            reviews: true,
            updateSuggestions: true,
            reviewedUpdates: true,
            reports: true,
            resolvedReports: true,
            savedPosts: true
          }
        }
      }
    });

    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User account not found.');
    }

    const effective = await RbacService.getEffectivePermissions(userId);

    let suspensionInfo: any = null;
    if (user.status === UserStatus.SUSPENDED) {
      const suspendAudit = await prisma.auditLog.findFirst({
        where: {
          entityType: 'User',
          entityId: userId,
          action: AuditAction.ADMIN_SUSPENDED_USER
        },
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { id: true, name: true, email: true } } }
      });
      if (suspendAudit) {
        let meta: any = {};
        try {
          meta = suspendAudit.metadata ? JSON.parse(suspendAudit.metadata) : {};
        } catch {}
        suspensionInfo = {
          suspendedAt: suspendAudit.createdAt.toISOString(),
          suspendedBy: suspendAudit.actor || null,
          reason: meta.reason || meta.note || null
        };
      }
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: {
        OR: [
          { entityId: userId, entityType: 'User' },
          { actorId: userId }
        ]
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        actor: { select: { id: true, name: true, email: true } }
      }
    });

    const recentAuditLogs = auditLogs.map((log) => {
      let parsedMeta: any = null;
      if (log.metadata) {
        try {
          parsedMeta = JSON.parse(log.metadata);
          // Strictly exclude secrets
          delete parsedMeta.password;
          delete parsedMeta.passwordHash;
          delete parsedMeta.token;
          delete parsedMeta.tokenHash;
          delete parsedMeta.codeHash;
          delete parsedMeta.refreshToken;
        } catch {
          parsedMeta = null;
        }
      }
      return {
        id: log.id,
        action: log.action,
        actorName: log.actor?.name || null,
        actorEmail: log.actor?.email || null,
        createdAt: log.createdAt.toISOString(),
        metadata: parsedMeta
      };
    });

    let skills: string[] = [];
    let interests: string[] = [];
    let careerInterests: string[] = [];
    if (user.profile) {
      try { skills = JSON.parse(user.profile.skills || '[]'); } catch {}
      try { interests = JSON.parse(user.profile.interests || '[]'); } catch {}
      try { careerInterests = JSON.parse(user.profile.careerInterests || '[]'); } catch {}
    }

    const isSuperAdmin = Boolean(user.isSuperAdmin) || effective.isSuperAdmin;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      role: user.role as UserRole,
      status: user.status as UserStatus,
      isSuperAdmin,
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
            skills,
            interests,
            careerInterests,
            bio: user.profile.bio,
            avatarUrl: user.profile.avatarUrl,
            createdAt: user.profile.createdAt.toISOString(),
            updatedAt: user.profile.updatedAt.toISOString()
          }
        : null,
      roles: user.roleAssignments.map((ra) => ({
        id: ra.role.id,
        name: ra.role.name,
        displayName: ra.role.displayName,
        description: ra.role.description,
        isSystem: ra.role.isSystem,
        assignedAt: ra.createdAt.toISOString(),
        assignedBy: ra.assignedBy || null
      })),
      effectivePermissions: {
        isSuperAdmin: effective.isSuperAdmin,
        permissions: Array.from(effective.permissions)
      },
      directPermissions: user.directPermissions.map((dp) => ({
        permissionId: dp.permissionId,
        reason: dp.reason,
        grantedAt: dp.createdAt.toISOString(),
        grantedBy: dp.grantedBy || null
      })),
      counts: user._count,
      suspensionInfo,
      recentAuditLogs
    };
  }

  static async createAdminUser(adminId: string, data: CreateAdminUserInput): Promise<any> {
    const existing = await prisma.user.findUnique({
      where: { email: data.email.toLowerCase() }
    });
    if (existing) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'A user with this email address already exists.');
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email.toLowerCase(),
        passwordHash,
        emailVerifiedAt: new Date(),
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        profile: {
          create: {
            institutionId: data.institutionId || null,
            degree: data.degree || null,
            department: data.department || null,
            academicYear: data.academicYear || null,
            location: data.location || null,
            bio: data.bio || null,
            skills: '[]',
            interests: '[]',
            careerInterests: '[]'
          }
        }
      },
      include: {
        profile: { include: { institution: true } }
      }
    });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_CREATED_USER,
      entityType: 'User',
      entityId: user.id,
      metadata: {
        email: user.email,
        name: user.name,
        role: user.role
      }
    });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      createdAt: user.createdAt.toISOString(),
      profile: user.profile
    };
  }

  static async updateUserProfile(
    adminId: string,
    userId: string,
    data: AdminUpdateUserProfileInput
  ): Promise<any> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true }
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.name && data.name !== user.name) {
        await tx.user.update({
          where: { id: userId },
          data: { name: data.name }
        });
      }

      const profileData: any = {};
      if (data.institutionId !== undefined) profileData.institutionId = data.institutionId;
      if (data.degree !== undefined) profileData.degree = data.degree;
      if (data.department !== undefined) profileData.department = data.department;
      if (data.academicYear !== undefined) profileData.academicYear = data.academicYear;
      if (data.location !== undefined) profileData.location = data.location;
      if (data.bio !== undefined) profileData.bio = data.bio;
      if (data.avatarUrl !== undefined) profileData.avatarUrl = data.avatarUrl;
      if (data.skills !== undefined) profileData.skills = JSON.stringify(data.skills);
      if (data.interests !== undefined) profileData.interests = JSON.stringify(data.interests);
      if (data.careerInterests !== undefined) profileData.careerInterests = JSON.stringify(data.careerInterests);

      if (Object.keys(profileData).length > 0) {
        await tx.profile.upsert({
          where: { userId },
          create: {
            userId,
            skills: '[]',
            interests: '[]',
            careerInterests: '[]',
            ...profileData
          },
          update: profileData
        });
      }

      return tx.user.findUnique({
        where: { id: userId },
        include: { profile: { include: { institution: true } } }
      });
    });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_UPDATED_USER_PROFILE,
      entityType: 'User',
      entityId: userId,
      metadata: {
        targetEmail: user.email,
        updatedFields: Object.keys(data)
      }
    });

    return {
      id: updated!.id,
      name: updated!.name,
      email: updated!.email,
      role: updated!.role,
      status: updated!.status,
      profile: updated!.profile
    };
  }

  static async updateUserStatus(
    adminId: string,
    userId: string,
    status: UserStatus,
    reason?: string
  ): Promise<any> {
    if (status === UserStatus.SUSPENDED && adminId === userId) {
      await logAuditEvent({
        actorId: adminId,
        action: AuditAction.PERMISSION_DENIED,
        entityType: 'User',
        entityId: userId,
        metadata: { attemptedAction: 'SUSPEND_USER', reason: 'SELF_SUSPENSION_BLOCKED' }
      });
      throw new AppError(400, 'SELF_SUSPENSION_FORBIDDEN', 'Administrators cannot suspend their own account');
    }

    let user: any;
    let updated: any;
    try {
      updated = await prisma.$transaction(async (tx) => {
        if (status === UserStatus.SUSPENDED) await RbacService.acquireSuperAdminMutationLock(tx);
        user = await tx.user.findUnique({
          where: { id: userId },
          include: { roleAssignments: { include: { role: true } } }
        });
        if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

        if (status === UserStatus.SUSPENDED) {
          const isSuperAdmin = Boolean(user.isSuperAdmin) || user.roleAssignments.some(
            (ra: any) => ra.role?.isActive && ra.role?.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN
          );
          if (isSuperAdmin) {
            const activeCount = await tx.user.count({ where: {
              status: UserStatus.ACTIVE,
              OR: [
                { isSuperAdmin: true },
                { roleAssignments: { some: { role: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN, isActive: true } } } }
              ]
            } });
            if (activeCount <= 1) throw new AppError(400, 'LAST_SUPER_ADMIN_PROTECTED', 'Cannot suspend the last active super-administrator account.');
          }
        }
        return tx.user.update({ where: { id: userId }, data: { status } });
      });
    } catch (error) {
      if (error instanceof AppError && ['LAST_SUPER_ADMIN_PROTECTED', 'SUPER_ADMIN_MUTATION_CONFLICT'].includes(error.code)) {
        await logAuditEvent({
          actorId: adminId,
          action: AuditAction.SUPER_ADMIN_PROTECTION_TRIGGERED,
          entityType: 'User',
          entityId: userId,
          metadata: { reason: error.code === 'LAST_SUPER_ADMIN_PROTECTED'
            ? 'Blocked suspending the last active super-administrator'
            : 'Blocked concurrent super-admin mutation; retry required' }
        });
      }
      throw error;
    }

    if (status === UserStatus.SUSPENDED) {
      await SessionService.revokeAll(userId);
    }

    await logAuditEvent({
      actorId: adminId,
      action: status === UserStatus.SUSPENDED ? AuditAction.ADMIN_SUSPENDED_USER : AuditAction.ADMIN_ACTIVATED_USER,
      entityType: 'User',
      entityId: userId,
      metadata: { targetEmail: user.email, newStatus: status, reason: reason || null }
    });

    return updated;
  }

  static async checkUserDependencies(userId: string): Promise<UserDependencyCheckDto> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    const [
      submissions,
      verifications,
      reviews,
      updateSuggestions,
      reviewedUpdates,
      reports,
      resolvedReports,
      sentInvitations
    ] = await Promise.all([
      prisma.discoveryPost.count({ where: { submittedById: userId } }),
      prisma.verification.count({ where: { ambassadorId: userId } }),
      prisma.submissionReview.count({ where: { reviewerId: userId } }),
      prisma.updateSuggestion.count({ where: { submittedById: userId } }),
      prisma.updateSuggestion.count({ where: { reviewedById: userId } }),
      prisma.report.count({ where: { reportedById: userId } }),
      prisma.report.count({ where: { resolvedById: userId } }),
      prisma.staffInvitation.count({ where: { invitedById: userId } })
    ]);

    const blockingCount =
      submissions +
      verifications +
      reviews +
      updateSuggestions +
      reviewedUpdates +
      reports +
      resolvedReports +
      sentInvitations;
    const canPermanentlyDelete = blockingCount === 0;

    return {
      userId,
      canPermanentlyDelete,
      blockingCount,
      dependencies: {
        submissions,
        verifications,
        reviews,
        updateSuggestions,
        reviewedUpdates,
        reports,
        resolvedReports,
        sentInvitations
      },
      reason: canPermanentlyDelete
        ? undefined
        : `User has ${blockingCount} dependent record(s) (submissions, reviews, verifications, reports, or invitations) that require data retention for operational and audit integrity.`
    };
  }

  static async deleteOrDeactivateUser(
    adminId: string,
    userId: string,
    options: { mode?: 'permanent' | 'deactivate'; reason?: string } = {}
  ): Promise<any> {
    if (adminId === userId) {
      await logAuditEvent({
        actorId: adminId,
        action: AuditAction.PERMISSION_DENIED,
        entityType: 'User',
        entityId: userId,
        metadata: { attemptedAction: 'DELETE_USER', reason: 'SELF_DELETION_BLOCKED' }
      });
      throw new AppError(400, 'SELF_DELETION_FORBIDDEN', 'Administrators cannot delete or deactivate their own account.');
    }

    const depCheck = await this.checkUserDependencies(userId);
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      include: { roleAssignments: { include: { role: true } } }
    });
    if (!targetUser) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    const mode = options.mode || 'permanent';

    // If permanent deletion requested but dependencies exist:
    if (mode === 'permanent' && !depCheck.canPermanentlyDelete) {
      throw new AppError(
        409,
        'DEPENDENT_RECORDS_EXIST',
        `Cannot permanently delete user because dependent records exist (${depCheck.reason}). Please deactivate or suspend the account instead.`
      );
    }

    // Super admin protection check
    const isTargetSuperAdmin =
      Boolean(targetUser.isSuperAdmin) ||
      targetUser.role === UserRole.SUPER_ADMIN ||
      targetUser.roleAssignments.some(
        (ra) => ra.role?.isActive && ra.role?.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN
      );

    if (isTargetSuperAdmin) {
      await prisma.$transaction(async (tx) => {
        await RbacService.acquireSuperAdminMutationLock(tx);
        const activeCount = await tx.user.count({
          where: {
            status: UserStatus.ACTIVE,
            OR: [
              { isSuperAdmin: true },
              { roleAssignments: { some: { role: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN, isActive: true } } } }
            ]
          }
        });
        if (activeCount <= 1) {
          throw new AppError(400, 'LAST_SUPER_ADMIN_PROTECTED', 'Cannot delete or deactivate the last active super-administrator account.');
        }
      });
    }

    if (mode === 'deactivate') {
      // Safe deactivation and anonymization
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: {
            status: UserStatus.SUSPENDED,
            name: '[Deactivated User]'
          }
        });

        await tx.profile.updateMany({
          where: { userId },
          data: {
            bio: null,
            location: null,
            avatarUrl: null,
            degree: null,
            department: null,
            academicYear: null,
            skills: '[]',
            interests: '[]',
            careerInterests: '[]'
          }
        });
      });

      await SessionService.revokeAll(userId);

      await logAuditEvent({
        actorId: adminId,
        action: AuditAction.ADMIN_DEACTIVATED_USER,
        entityType: 'User',
        entityId: userId,
        metadata: {
          targetEmail: targetUser.email,
          reason: options.reason || 'Deactivated with dependency retention',
          blockingCount: depCheck.blockingCount
        }
      });

      return {
        success: true,
        mode: 'deactivated',
        message: 'User account has been safely deactivated and anonymized, preserving dependent records and audit trail.'
      };
    } else {
      // Permanent deletion (0 blocking dependencies)
      // Log audit event FIRST before user is removed from database
      await logAuditEvent({
        actorId: adminId,
        action: AuditAction.ADMIN_DELETED_USER,
        entityType: 'User',
        entityId: userId,
        metadata: {
          deletedEmail: targetUser.email,
          deletedName: targetUser.name,
          reason: options.reason || null
        }
      });

      await SessionService.revokeAll(userId);

      await prisma.user.delete({
        where: { id: userId }
      });

      return {
        success: true,
        mode: 'deleted',
        message: 'User account and associated records were permanently deleted.'
      };
    }
  }

  static async updateUserRole(adminId: string, userId: string, role: UserRole): Promise<any> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    const actingEffective = await RbacService.getEffectivePermissions(adminId);

    // If changing to an administrative role, require STAFF_MANAGEMENT_ASSIGN_ROLES
    if (role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) {
      if (!RbacService.hasPermission(actingEffective, AppPermission.STAFF_MANAGEMENT_ASSIGN_ROLES)) {
        throw new AppError(
          403,
          'PERMISSION_DENIED',
          'You need staff_management.assign_roles permission to assign administrative roles.'
        );
      }
    }

    // Privilege escalation check: non-super-admins cannot grant SUPER_ADMIN
    if (role === UserRole.SUPER_ADMIN && !actingEffective.isSuperAdmin) {
      await logAuditEvent({
        actorId: adminId,
        action: AuditAction.PRIVILEGE_ESCALATION_BLOCKED,
        entityType: 'User',
        entityId: userId,
        metadata: { attemptedRole: UserRole.SUPER_ADMIN }
      });
      throw new AppError(
        403,
        'PRIVILEGE_ESCALATION_DENIED',
        'Only an active super-administrator can grant the SUPER_ADMIN role.'
      );
    }

    try {
      return await prisma.$transaction(async (tx) => {
      if (role !== UserRole.SUPER_ADMIN) {
        await RbacService.acquireSuperAdminMutationLock(tx);
        const freshTarget = await tx.user.findUnique({ where: { id: userId }, include: { roleAssignments: { include: { role: true } } } });
        if (!freshTarget) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
        const isTargetSuperAdmin = Boolean(freshTarget.isSuperAdmin) || freshTarget.role === UserRole.SUPER_ADMIN ||
          freshTarget.roleAssignments.some((ra) => ra.role.isActive && ra.role.name === SYSTEM_ROLE_NAMES.SUPER_ADMIN);
        if (isTargetSuperAdmin) {
          const activeCount = await tx.user.count({ where: {
            status: UserStatus.ACTIVE,
            OR: [
              { isSuperAdmin: true },
              { roleAssignments: { some: { role: { name: SYSTEM_ROLE_NAMES.SUPER_ADMIN, isActive: true } } } }
            ]
          } });
          if (activeCount <= 1) throw new AppError(400, 'LAST_SUPER_ADMIN_PROTECTED', 'Cannot remove the SUPER_ADMIN role from the last active super-administrator.');
        }
      }
      const isNewSuperAdmin = role === UserRole.SUPER_ADMIN;
      const updated = await tx.user.update({
        where: { id: userId },
        data: {
          role,
          isSuperAdmin: isNewSuperAdmin,
          status: UserStatus.ACTIVE
        }
      });

      // Synchronize UserRoleAssignment for system roles
      const systemRoleName =
        role === UserRole.SUPER_ADMIN
          ? SYSTEM_ROLE_NAMES.SUPER_ADMIN
          : role === UserRole.ADMIN
          ? SYSTEM_ROLE_NAMES.ADMIN
          : role === UserRole.AMBASSADOR
          ? SYSTEM_ROLE_NAMES.AMBASSADOR
          : null;

      const systemRoles = await tx.role.findMany({
        where: {
          name: {
            in: [
              SYSTEM_ROLE_NAMES.SUPER_ADMIN,
              SYSTEM_ROLE_NAMES.ADMIN,
              SYSTEM_ROLE_NAMES.AMBASSADOR
            ]
          }
        }
      });

      const systemRoleIds = systemRoles.map((r) => r.id);
      await tx.userRoleAssignment.deleteMany({
        where: {
          userId,
          roleId: { in: systemRoleIds }
        }
      });

      if (systemRoleName) {
        const targetRole = systemRoles.find((r) => r.name === systemRoleName);
        if (targetRole) {
          await tx.userRoleAssignment.create({
            data: {
              userId,
              roleId: targetRole.id,
              assignedById: adminId
            }
          });
        }
      }

      await logAuditEvent(
        {
          actorId: adminId,
          action: role === UserRole.AMBASSADOR ? AuditAction.ADMIN_APPROVED_AMBASSADOR : 'ADMIN_CHANGED_ROLE',
          entityType: 'User',
          entityId: userId,
          metadata: { targetEmail: user.email, newRole: role, isSuperAdmin: isNewSuperAdmin }
        },
        tx
      );

      return updated;
      });
    } catch (error) {
      if (error instanceof AppError && ['LAST_SUPER_ADMIN_PROTECTED', 'SUPER_ADMIN_MUTATION_CONFLICT'].includes(error.code)) {
        await logAuditEvent({
          actorId: adminId,
          action: AuditAction.SUPER_ADMIN_PROTECTION_TRIGGERED,
          entityType: 'User',
          entityId: userId,
          metadata: { reason: error.code === 'LAST_SUPER_ADMIN_PROTECTED'
            ? 'Blocked demoting the last usable super-admin'
            : 'Blocked concurrent super-admin mutation; retry required' }
        });
      }
      throw error;
    }
  }

  static async getAmbassadors(): Promise<any> {
    const ambassadors = await prisma.user.findMany({
      where: {
        OR: [
          { role: UserRole.AMBASSADOR },
          { status: UserStatus.PENDING_AMBASSADOR }
        ]
      },
      include: {
        profile: { include: { institution: true } },
        _count: {
          select: { verifications: true, reviews: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return ambassadors.map((a) => ({
      id: a.id,
      name: a.name,
      email: a.email,
      role: a.role,
      status: a.status,
      institution: a.profile?.institution?.name || null,
      department: a.profile?.department || null,
      verificationsCount: a._count.verifications,
      reviewsCount: a._count.reviews,
      createdAt: a.createdAt.toISOString()
    }));
  }

  static async approveAmbassador(adminId: string, userId: string): Promise<any> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.user.update({
        where: { id: userId },
        data: {
          role: UserRole.AMBASSADOR,
          status: UserStatus.ACTIVE
        }
      });

      const ambassadorRole = await tx.role.findUnique({
        where: { name: SYSTEM_ROLE_NAMES.AMBASSADOR }
      });
      if (ambassadorRole) {
        await tx.userRoleAssignment.upsert({
          where: {
            userId_roleId: {
              userId,
              roleId: ambassadorRole.id
            }
          },
          create: {
            userId,
            roleId: ambassadorRole.id,
            assignedById: adminId
          },
          update: {}
        });
      }

      await logAuditEvent(
        {
          actorId: adminId,
          action: AuditAction.ADMIN_APPROVED_AMBASSADOR,
          entityType: 'User',
          entityId: userId,
          metadata: { email: user.email, name: user.name }
        },
        tx
      );

      return res;
    });

    await createNotification({
      userId,
      type: NotificationType.SYSTEM,
      title: 'Ambassador Application Approved! 🛡️',
      message: 'You have been granted Ambassador privileges. You can now access the Review Queue to verify opportunities.',
      link: '/ambassador'
    });

    return updated;
  }

  static async revokeAmbassador(adminId: string, userId: string): Promise<any> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.user.update({
        where: { id: userId },
        data: {
          role: UserRole.USER,
          status: UserStatus.ACTIVE
        }
      });

      const ambassadorRole = await tx.role.findUnique({
        where: { name: SYSTEM_ROLE_NAMES.AMBASSADOR }
      });
      if (ambassadorRole) {
        await tx.userRoleAssignment.deleteMany({
          where: {
            userId,
            roleId: ambassadorRole.id
          }
        });
      }

      await logAuditEvent(
        {
          actorId: adminId,
          action: AuditAction.ADMIN_REVOKED_AMBASSADOR,
          entityType: 'User',
          entityId: userId,
          metadata: { email: user.email }
        },
        tx
      );

      return res;
    });

    return updated;
  }

  static async getOpportunitiesSummary(): Promise<OpportunitySummaryDto> {
    const now = new Date();
    const [
      total,
      published,
      draft,
      pendingReview,
      changesRequested,
      rejected,
      archived,
      flagged,
      expired
    ] = await Promise.all([
      prisma.discoveryPost.count(),
      prisma.discoveryPost.count({ where: { status: PostStatus.APPROVED } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.DRAFT } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.PENDING_REVIEW } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.CHANGES_REQUESTED } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.REJECTED } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.ARCHIVED } }),
      prisma.discoveryPost.count({ where: { status: PostStatus.FLAGGED } }),
      prisma.discoveryPost.count({
        where: {
          OR: [
            { status: PostStatus.EXPIRED },
            {
              deadline: { lt: now },
              status: { notIn: [PostStatus.ARCHIVED, PostStatus.FLAGGED, PostStatus.REJECTED] }
            }
          ]
        }
      })
    ]);

    return {
      total,
      published,
      draft,
      pendingReview,
      changesRequested,
      rejected,
      archived,
      flagged,
      expired
    };
  }

  static async getAllPosts(query: any): Promise<any> {
    const page = Math.max(1, parseInt(query.page as any) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit as any) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;
    if (query.mode) where.mode = query.mode;
    if (query.categoryId) where.categoryId = query.categoryId;

    if (query.location && String(query.location).trim()) {
      where.location = { contains: String(query.location).trim() };
    }

    if (query.closingSoon) {
      const now = new Date();
      const in14Days = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      where.deadline = {
        gte: now,
        lte: in14Days
      };
    }

    if (query.search && String(query.search).trim()) {
      const term = String(query.search).trim();
      where.OR = [
        { title: { contains: term } },
        { organizer: { contains: term } },
        { description: { contains: term } },
        { tags: { contains: term } }
      ];
    }

    const sortField = query.sortBy || 'createdAt';
    const sortDir = (query.sortOrder || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';
    const orderBy: any = [{ [sortField]: sortDir }, { id: 'desc' }];

    const [total, posts] = await Promise.all([
      prisma.discoveryPost.count({ where }),
      prisma.discoveryPost.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          category: true,
          submittedBy: { select: { id: true, name: true, email: true, role: true } },
          verification: {
            include: {
              ambassador: { select: { id: true, name: true, email: true } }
            }
          },
          _count: {
            select: { reviews: true, reports: true, savedBy: true, updateSuggestions: true }
          }
        }
      })
    ]);

    return {
      posts: posts.map((p) => ({
        ...p,
        tags: JSON.parse(p.tags || '[]'),
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
        deadline: p.deadline ? p.deadline.toISOString() : null,
        eventDate: p.eventDate ? p.eventDate.toISOString() : null,
        expiresAt: p.expiresAt ? p.expiresAt.toISOString() : null
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }

  static async getPostById(postId: string): Promise<any> {
    const post = await prisma.discoveryPost.findUnique({
      where: { id: postId },
      include: {
        category: true,
        submittedBy: { select: { id: true, name: true, email: true, role: true } },
        verification: {
          include: {
            ambassador: {
              select: {
                id: true,
                name: true,
                email: true,
                profile: { include: { institution: true } }
              }
            }
          }
        },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true, role: true } }
          },
          orderBy: { createdAt: 'desc' }
        },
        reports: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            reportedBy: { select: { id: true, name: true, email: true } },
            resolvedBy: { select: { id: true, name: true, email: true } }
          }
        },
        _count: {
          select: { reviews: true, reports: true, savedBy: true, updateSuggestions: true }
        }
      }
    });

    if (!post) {
      throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: {
        entityType: 'DiscoveryPost',
        entityId: postId
      },
      include: {
        actor: { select: { id: true, name: true, email: true, role: true } }
      },
      orderBy: { createdAt: 'desc' },
      take: 20
    });

    return {
      ...post,
      tags: JSON.parse(post.tags || '[]'),
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
      publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
      deadline: post.deadline ? post.deadline.toISOString() : null,
      eventDate: post.eventDate ? post.eventDate.toISOString() : null,
      expiresAt: post.expiresAt ? post.expiresAt.toISOString() : null,
      verification: post.verification
        ? {
            ...post.verification,
            checklist: post.verification.checklist ? JSON.parse(post.verification.checklist) : null,
            verifiedAt: post.verification.verifiedAt.toISOString(),
            lastCheckedAt: post.verification.lastCheckedAt.toISOString()
          }
        : null,
      reviews: post.reviews.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString()
      })),
      reports: post.reports.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null
      })),
      auditTrail: auditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        actor: log.actor,
        metadata: log.metadata ? (typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata) : null,
        createdAt: log.createdAt.toISOString()
      }))
    };
  }

  static async createPost(adminId: string, data: CreateAdminPostInput): Promise<any> {
    const actingPerms = await RbacService.getEffectivePermissions(adminId);
    if (!RbacService.hasPermission(actingPerms, AppPermission.OPPORTUNITIES_CREATE)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to create opportunities.');
    }

    const initialStatus = data.status || PostStatus.DRAFT;
    if (initialStatus === PostStatus.APPROVED && !RbacService.hasPermission(actingPerms, AppPermission.OPPORTUNITIES_APPROVE)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to directly publish opportunities.');
    }

    const duplicateCheck = await PostsService.preflightDuplicateCheck({
      title: data.title,
      organizer: data.organizer,
      sourceUrl: data.sourceUrl,
      deadline: data.deadline
    });

    const post = await prisma.discoveryPost.create({
      data: {
        title: data.title.trim(),
        type: data.type,
        description: data.description.trim(),
        organizer: data.organizer.trim(),
        sourceUrl: data.sourceUrl.trim(),
        sourceType: data.sourceType || 'ADMIN_ENTRY',
        location: data.location?.trim() || null,
        mode: data.mode || PostMode.ONLINE,
        deadline: data.deadline ? new Date(data.deadline) : null,
        eventDate: data.eventDate ? new Date(data.eventDate) : null,
        eligibility: data.eligibility?.trim() || null,
        tags: JSON.stringify(data.tags || []),
        imageUrl: data.imageUrl || null,
        categoryId: data.categoryId || null,
        status: initialStatus,
        isFeatured: Boolean(data.isFeatured),
        submittedById: adminId,
        publishedAt: initialStatus === PostStatus.APPROVED ? new Date() : null
      },
      include: {
        category: true,
        submittedBy: { select: { id: true, name: true, email: true, role: true } }
      }
    });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_CREATED_POST,
      entityType: 'DiscoveryPost',
      entityId: post.id,
      metadata: {
        title: post.title,
        status: post.status,
        type: post.type,
        hasDuplicateWarning: duplicateCheck.hasDuplicateWarning
      }
    });

    return {
      post: {
        ...post,
        tags: JSON.parse(post.tags || '[]'),
        createdAt: post.createdAt.toISOString(),
        updatedAt: post.updatedAt.toISOString(),
        publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
        deadline: post.deadline ? post.deadline.toISOString() : null,
        eventDate: post.eventDate ? post.eventDate.toISOString() : null
      },
      duplicateWarning: duplicateCheck.hasDuplicateWarning ? duplicateCheck : undefined
    };
  }

  static async updatePost(adminId: string, postId: string, data: UpdateAdminPostInput): Promise<any> {
    const actingPerms = await RbacService.getEffectivePermissions(adminId);
    if (!RbacService.hasPermission(actingPerms, AppPermission.OPPORTUNITIES_EDIT)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to edit opportunities.');
    }

    const post = await prisma.discoveryPost.findUnique({ where: { id: postId } });
    if (!post) {
      throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');
    }

    if (data.status && data.status !== post.status) {
      let requiredPerm: AppPermission;
      if (data.status === PostStatus.APPROVED) {
        requiredPerm = AppPermission.OPPORTUNITIES_APPROVE;
      } else if (data.status === PostStatus.REJECTED) {
        requiredPerm = AppPermission.OPPORTUNITIES_REJECT;
      } else if (data.status === PostStatus.ARCHIVED || data.status === PostStatus.FLAGGED) {
        requiredPerm = AppPermission.OPPORTUNITIES_SUSPEND;
      } else {
        requiredPerm = AppPermission.OPPORTUNITIES_EDIT;
      }

      if (!RbacService.hasPermission(actingPerms, requiredPerm)) {
        throw new AppError(
          403,
          'FORBIDDEN',
          `You do not have permission (${requiredPerm}) to transition opportunity status to ${data.status}.`
        );
      }
    }

    const updated = await prisma.discoveryPost.update({
      where: { id: postId },
      data: {
        ...(data.title !== undefined ? { title: data.title.trim() } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.description !== undefined ? { description: data.description.trim() } : {}),
        ...(data.organizer !== undefined ? { organizer: data.organizer.trim() } : {}),
        ...(data.sourceUrl !== undefined ? { sourceUrl: data.sourceUrl.trim() } : {}),
        ...(data.sourceType !== undefined ? { sourceType: data.sourceType?.trim() || null } : {}),
        ...(data.location !== undefined ? { location: data.location?.trim() || null } : {}),
        ...(data.mode !== undefined ? { mode: data.mode } : {}),
        ...(data.deadline !== undefined ? { deadline: data.deadline ? new Date(data.deadline) : null } : {}),
        ...(data.eventDate !== undefined ? { eventDate: data.eventDate ? new Date(data.eventDate) : null } : {}),
        ...(data.eligibility !== undefined ? { eligibility: data.eligibility?.trim() || null } : {}),
        ...(data.tags !== undefined ? { tags: JSON.stringify(data.tags) } : {}),
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId || null } : {}),
        ...(data.isFeatured !== undefined ? { isFeatured: Boolean(data.isFeatured) } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.status === PostStatus.APPROVED && !post.publishedAt ? { publishedAt: new Date() } : {})
      },
      include: {
        category: true,
        submittedBy: { select: { id: true, name: true, email: true, role: true } }
      }
    });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_UPDATED_POST,
      entityType: 'DiscoveryPost',
      entityId: postId,
      metadata: {
        updatedFields: Object.keys(data),
        previousStatus: post.status,
        newStatus: updated.status
      }
    });

    return {
      ...updated,
      tags: JSON.parse(updated.tags || '[]'),
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      publishedAt: updated.publishedAt ? updated.publishedAt.toISOString() : null,
      deadline: updated.deadline ? updated.deadline.toISOString() : null,
      eventDate: updated.eventDate ? updated.eventDate.toISOString() : null
    };
  }

  static async overridePostStatus(
    adminId: string,
    postId: string,
    data: { status: PostStatus; reason?: string },
    txClient?: any
  ): Promise<any> {
    const actingPerms = await RbacService.getEffectivePermissions(adminId);
    let requiredPerm: AppPermission;
    if (data.status === PostStatus.APPROVED) {
      requiredPerm = AppPermission.OPPORTUNITIES_APPROVE;
    } else if (data.status === PostStatus.REJECTED) {
      requiredPerm = AppPermission.OPPORTUNITIES_REJECT;
    } else if (data.status === PostStatus.ARCHIVED || data.status === PostStatus.FLAGGED) {
      requiredPerm = AppPermission.OPPORTUNITIES_SUSPEND;
    } else {
      requiredPerm = AppPermission.OPPORTUNITIES_EDIT;
    }

    if (!RbacService.hasPermission(actingPerms, requiredPerm)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        `You do not have the required permission (${requiredPerm}) to set opportunity status to ${data.status}.`
      );
    }

    const execute = async (client: any) => {
      const post = await client.discoveryPost.findUnique({ where: { id: postId } });
      if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');

      const updated = await client.discoveryPost.update({
        where: { id: postId },
        data: {
          status: data.status,
          ...(data.status === PostStatus.APPROVED && !post.publishedAt ? { publishedAt: new Date() } : {})
        }
      });

      await client.submissionReview.create({
        data: {
          postId,
          reviewerId: adminId,
          action: 'ADMIN_OVERRIDE',
          comments: `Admin status override to ${data.status}. Reason: ${data.reason || 'Platform administrative action'}`
        }
      });

      await logAuditEvent(
        {
          actorId: adminId,
          action: AuditAction.ADMIN_OVERRODE_POST_STATUS,
          entityType: 'DiscoveryPost',
          entityId: postId,
          metadata: { previousStatus: post.status, newStatus: data.status, reason: data.reason }
        },
        client
      );

      return { updated, post };
    };

    const { updated, post } = txClient
      ? await execute(txClient)
      : await prisma.$transaction(async (tx) => execute(tx));

    if (post.submittedById && post.submittedById !== adminId) {
      if (data.status === PostStatus.APPROVED) {
        await createNotification(
          {
            userId: post.submittedById,
            type: NotificationType.POST_APPROVED,
            title: 'Opportunity Approved! 🎉',
            message: `Your opportunity submission "${post.title}" has been approved and published.`,
            link: `/discoveries/${postId}`
          },
          txClient
        );
      } else if (data.status === PostStatus.REJECTED) {
        await createNotification(
          {
            userId: post.submittedById,
            type: NotificationType.POST_REJECTED,
            title: 'Opportunity Not Approved',
            message: `Your opportunity submission "${post.title}" was not approved. ${data.reason ? `Reason: ${data.reason}` : ''}`.trim(),
            link: '/contributions'
          },
          txClient
        );
      } else if (data.status === PostStatus.CHANGES_REQUESTED) {
        await createNotification(
          {
            userId: post.submittedById,
            type: NotificationType.POST_CHANGES_REQUESTED,
            title: 'Changes Requested on Your Submission',
            message: `Changes were requested for "${post.title}". ${data.reason ? `Feedback: ${data.reason}` : ''}`.trim(),
            link: '/contributions'
          },
          txClient
        );
      }
    }

    return updated;
  }

  static async deletePost(adminId: string, postId: string): Promise<any> {
    const actingPerms = await RbacService.getEffectivePermissions(adminId);
    if (!RbacService.hasPermission(actingPerms, AppPermission.OPPORTUNITIES_DELETE)) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to delete opportunities.');
    }

    const post = await prisma.discoveryPost.findUnique({ where: { id: postId } });
    if (!post) {
      throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');
    }

    await prisma.discoveryPost.delete({ where: { id: postId } });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_DELETED_POST,
      entityType: 'DiscoveryPost',
      entityId: postId,
      metadata: { title: post.title, organizer: post.organizer, status: post.status }
    });

    return { id: postId, deleted: true };
  }

  static async getAuditLogs(query: any): Promise<any> {
    const page = Math.max(1, parseInt(query.page as any) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit as any) || 30));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.action) where.action = query.action;
    if (query.entityType) where.entityType = query.entityType;
    if (query.actorId) where.actorId = query.actorId;

    const [total, logs] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: {
            select: { id: true, name: true, email: true, role: true }
          }
        }
      })
    ]);

    return {
      logs: logs.map((l) => ({
        id: l.id,
        actorId: l.actorId,
        actor: l.actor,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        metadata: l.metadata ? JSON.parse(l.metadata) : null,
        createdAt: l.createdAt.toISOString()
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }

  static async getReports(query: any): Promise<any> {
    const page = Math.max(1, parseInt(query.page as any) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit as any) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.reason) where.reason = query.reason;

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      where.OR = [
        { id: { contains: term } },
        { description: { contains: term } },
        { post: { title: { contains: term } } },
        { post: { organizer: { contains: term } } }
      ];
    }

    const sortField = query.sortBy === 'status' ? 'status' : 'createdAt';
    const sortDirection = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const orderBy: any = [
      { [sortField]: sortDirection },
      { id: 'desc' }
    ];

    const [total, reports] = await Promise.all([
      prisma.report.count({ where }),
      prisma.report.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          post: {
            select: {
              id: true,
              title: true,
              organizer: true,
              type: true,
              status: true,
              sourceUrl: true
            }
          },
          reportedBy: {
            select: {
              id: true,
              name: true,
              email: true,
              status: true,
              role: true
            }
          },
          resolvedBy: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      })
    ]);

    return {
      reports: reports.map((r) => ({
        id: r.id,
        postId: r.postId,
        post: r.post
          ? {
              id: r.post.id,
              title: r.post.title,
              organizer: r.post.organizer,
              type: r.post.type,
              status: r.post.status,
              sourceUrl: r.post.sourceUrl
            }
          : null,
        reportedById: r.reportedById,
        reportedBy: r.reportedBy
          ? {
              id: r.reportedBy.id,
              name: r.reportedBy.name,
              email: r.reportedBy.email,
              status: r.reportedBy.status,
              role: r.reportedBy.role
            }
          : null,
        reason: r.reason,
        description: r.description,
        status: r.status,
        resolvedById: r.resolvedById,
        resolvedBy: r.resolvedBy
          ? {
              id: r.resolvedBy.id,
              name: r.resolvedBy.name,
              email: r.resolvedBy.email
            }
          : null,
        resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString()
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async getReportsSummary(): Promise<any> {
    const [total, pending, underReview, resolved, dismissed] = await Promise.all([
      prisma.report.count(),
      prisma.report.count({ where: { status: ReportStatus.PENDING } }),
      prisma.report.count({ where: { status: ReportStatus.UNDER_REVIEW } }),
      prisma.report.count({ where: { status: ReportStatus.RESOLVED } }),
      prisma.report.count({ where: { status: ReportStatus.DISMISSED } })
    ]);

    return {
      total,
      pending,
      underReview,
      resolved,
      dismissed
    };
  }

  static async getReportById(reportId: string): Promise<any> {
    const report = await prisma.report.findUnique({
      where: { id: reportId },
      include: {
        post: {
          include: {
            category: true,
            submittedBy: {
              select: { id: true, name: true, email: true }
            }
          }
        },
        reportedBy: {
          select: {
            id: true,
            name: true,
            email: true,
            status: true,
            role: true,
            createdAt: true
          }
        },
        resolvedBy: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      }
    });

    if (!report) {
      throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
    }

    const auditLogs = await prisma.auditLog.findMany({
      where: {
        entityType: 'Report',
        entityId: reportId
      },
      include: {
        actor: {
          select: { id: true, name: true, email: true, role: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return {
      id: report.id,
      postId: report.postId,
      post: report.post
        ? {
            id: report.post.id,
            title: report.post.title,
            organizer: report.post.organizer,
            type: report.post.type,
            status: report.post.status,
            sourceUrl: report.post.sourceUrl,
            location: report.post.location,
            mode: report.post.mode,
            deadline: report.post.deadline ? report.post.deadline.toISOString() : null,
            eventDate: report.post.eventDate ? report.post.eventDate.toISOString() : null,
            eligibility: report.post.eligibility,
            category: report.post.category ? report.post.category.name : null,
            submittedBy: report.post.submittedBy
          }
        : null,
      reportedById: report.reportedById,
      reportedBy: report.reportedBy
        ? {
            id: report.reportedBy.id,
            name: report.reportedBy.name,
            email: report.reportedBy.email,
            status: report.reportedBy.status,
            role: report.reportedBy.role,
            createdAt: report.reportedBy.createdAt.toISOString()
          }
        : null,
      reason: report.reason,
      description: report.description,
      status: report.status,
      resolvedById: report.resolvedById,
      resolvedBy: report.resolvedBy
        ? {
            id: report.resolvedBy.id,
            name: report.resolvedBy.name,
            email: report.resolvedBy.email
          }
        : null,
      resolvedAt: report.resolvedAt ? report.resolvedAt.toISOString() : null,
      createdAt: report.createdAt.toISOString(),
      auditTrail: auditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        actor: log.actor,
        metadata: log.metadata ? (typeof log.metadata === 'string' ? JSON.parse(log.metadata) : log.metadata) : null,
        createdAt: log.createdAt.toISOString()
      }))
    };
  }

  static async updateReportStatus(
    adminId: string,
    reportId: string,
    data: {
      status: ReportStatus;
      notes?: string;
      actionTaken?: string;
      overridePostStatus?: PostStatus;
      expectedStatus?: ReportStatus;
    }
  ): Promise<any> {
    const result = await prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({
        where: { id: reportId },
        include: {
          post: {
            select: { id: true, title: true, organizer: true, status: true }
          }
        }
      });

      if (!report) {
        throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
      }

      if (report.status === ReportStatus.RESOLVED || report.status === ReportStatus.DISMISSED) {
        throw new AppError(
          400,
          'INVALID_STATE_TRANSITION',
          `Report has already been finalized as ${report.status} and cannot be transitioned.`
        );
      }

      if (data.expectedStatus && report.status !== data.expectedStatus) {
        throw new AppError(
          409,
          'CONCURRENT_MODIFICATION',
          `Report status was modified concurrently. Expected "${data.expectedStatus}" but current status is "${report.status}". Please refresh.`
        );
      }

      if (report.status === data.status) {
        throw new AppError(
          400,
          'INVALID_STATE_TRANSITION',
          `Report is already in ${data.status} status.`
        );
      }

      // Validate lifecycle transitions
      // PENDING -> UNDER_REVIEW, RESOLVED, DISMISSED
      // UNDER_REVIEW -> RESOLVED, DISMISSED
      if (report.status === ReportStatus.UNDER_REVIEW && data.status === ReportStatus.PENDING) {
        throw new AppError(
          400,
          'INVALID_STATE_TRANSITION',
          'Cannot revert a report under review back to pending.'
        );
      }

      const note = (data.notes || data.actionTaken || '').trim();
      if (
        (data.status === ReportStatus.RESOLVED || data.status === ReportStatus.DISMISSED) &&
        note.length < 3
      ) {
        throw new AppError(
          400,
          'NOTES_REQUIRED',
          'A resolution or dismissal explanation note of at least 3 characters is required.'
        );
      }

      const updateData: any = {
        status: data.status
      };

      if (data.status === ReportStatus.RESOLVED || data.status === ReportStatus.DISMISSED) {
        updateData.resolvedById = adminId;
        updateData.resolvedAt = new Date();
      }

      const updateResult = await tx.report.updateMany({
        where: {
          id: reportId,
          status: report.status
        },
        data: updateData
      });

      if (updateResult.count === 0) {
        throw new AppError(
          409,
          'CONCURRENT_MODIFICATION',
          'The report was modified concurrently by another administrator. Please refresh and try again.'
        );
      }

      // Optional explicit moderation action on the reported opportunity inside SAME transaction
      if (data.overridePostStatus) {
        // Enforce that acting admin possesses permission to moderate opportunity status
        const actingPerms = await RbacService.getEffectivePermissions(adminId);
        let requiredPostPerm: AppPermission = AppPermission.OPPORTUNITIES_EDIT;
        if (data.overridePostStatus === PostStatus.APPROVED) {
          requiredPostPerm = AppPermission.OPPORTUNITIES_APPROVE;
        } else if (data.overridePostStatus === PostStatus.REJECTED) {
          requiredPostPerm = AppPermission.OPPORTUNITIES_REJECT;
        } else if (data.overridePostStatus === PostStatus.ARCHIVED || data.overridePostStatus === PostStatus.FLAGGED) {
          requiredPostPerm = AppPermission.OPPORTUNITIES_SUSPEND;
        }

        if (!RbacService.hasPermission(actingPerms, requiredPostPerm)) {
          throw new AppError(
            403,
            'MODERATION_PERMISSION_REQUIRED',
            `You do not have permission (${requiredPostPerm}) to alter opportunity status as part of report resolution.`
          );
        }

        await AdminService.overridePostStatus(
          adminId,
          report.postId,
          {
            status: data.overridePostStatus,
            reason: `Moderation override executed via report ${reportId}: ${note}`
          },
          tx
        );
      }

      let auditAction = AuditAction.ADMIN_REVIEWED_REPORT;
      if (data.status === ReportStatus.RESOLVED) {
        auditAction = AuditAction.ADMIN_RESOLVED_REPORT;
      } else if (data.status === ReportStatus.DISMISSED) {
        auditAction = AuditAction.ADMIN_DISMISSED_REPORT;
      }

      await logAuditEvent(
        {
          actorId: adminId,
          action: auditAction,
          entityType: 'Report',
          entityId: reportId,
          metadata: {
            previousStatus: report.status,
            newStatus: data.status,
            notes: note || null,
            actionTaken: data.actionTaken || null,
            overridePostStatus: data.overridePostStatus || null,
            postId: report.postId,
            postTitle: report.post?.title || null
          }
        },
        tx
      );

      const updated = await tx.report.findUniqueOrThrow({
        where: { id: reportId },
        include: {
          post: {
            select: { id: true, title: true, organizer: true, status: true }
          },
          reportedBy: {
            select: { id: true, name: true, email: true }
          },
          resolvedBy: {
            select: { id: true, name: true, email: true }
          }
        }
      });

      return {
        id: updated.id,
        postId: updated.postId,
        post: updated.post,
        reportedById: updated.reportedById,
        reportedBy: updated.reportedBy,
        reason: updated.reason,
        description: updated.description,
        status: updated.status,
        resolvedById: updated.resolvedById,
        resolvedBy: updated.resolvedBy,
        resolvedAt: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
        createdAt: updated.createdAt.toISOString()
      };
    });

    if (result.status === ReportStatus.RESOLVED && result.reportedById) {
      await createNotification({
        userId: result.reportedById,
        type: NotificationType.SYSTEM,
        title: 'Update on Your Report',
        message: `The report you submitted for "${result.post?.title || 'an opportunity'}" has been reviewed and resolved. Thank you for helping keep NxtOpp safe.`,
        link: '/explore'
      });
    }

    return result;
  }

  static async resolveReport(
    adminId: string,
    reportId: string,
    data: { status: ReportStatus; actionTaken?: string; notes?: string; overridePostStatus?: PostStatus }
  ): Promise<any> {
    return this.updateReportStatus(adminId, reportId, data);
  }
}
