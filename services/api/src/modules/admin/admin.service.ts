import { prisma } from '../../lib/prisma';
import { logAuditEvent } from '../../lib/audit';
import { createNotification } from '../../lib/notifications';
import { AppError } from '../../middleware/error';
import { SessionService } from '../auth/session.service';
import {
  UserRole,
  UserStatus,
  PostStatus,
  AuditAction,
  NotificationType,
  ReportStatus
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

  static async getUsers(query: any): Promise<any> {
    const page = Math.max(1, parseInt(query.page as any) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit as any) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.role) where.role = query.role;
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { email: { contains: query.search } }
      ];
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          profile: { include: { institution: true } },
          _count: {
            select: {
              submissions: true,
              verifications: true,
              savedPosts: true
            }
          }
        }
      })
    ]);

    return {
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
        createdAt: u.createdAt.toISOString(),
        institution: u.profile?.institution?.name || null,
        degree: u.profile?.degree || null,
        counts: u._count
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }

  static async updateUserStatus(adminId: string, userId: string, status: UserStatus): Promise<any> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { status }
    });

    if (status === UserStatus.SUSPENDED) {
      await SessionService.revokeAll(userId);
    }

    await logAuditEvent({
      actorId: adminId,
      action: status === UserStatus.SUSPENDED ? AuditAction.ADMIN_SUSPENDED_USER : AuditAction.ADMIN_ACTIVATED_USER,
      entityType: 'User',
      entityId: userId,
      metadata: { targetEmail: user.email, newStatus: status }
    });

    return updated;
  }

  static async updateUserRole(adminId: string, userId: string, role: UserRole): Promise<any> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        role,
        status: UserStatus.ACTIVE
      }
    });

    await logAuditEvent({
      actorId: adminId,
      action: role === UserRole.AMBASSADOR ? AuditAction.ADMIN_APPROVED_AMBASSADOR : 'ADMIN_CHANGED_ROLE',
      entityType: 'User',
      entityId: userId,
      metadata: { targetEmail: user.email, newRole: role }
    });

    return updated;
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

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        role: UserRole.AMBASSADOR,
        status: UserStatus.ACTIVE
      }
    });

    await createNotification({
      userId,
      type: NotificationType.SYSTEM,
      title: 'Ambassador Application Approved! 🛡️',
      message: 'You have been granted Ambassador privileges. You can now access the Review Queue to verify opportunities.',
      link: '/ambassador'
    });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_APPROVED_AMBASSADOR,
      entityType: 'User',
      entityId: userId,
      metadata: { email: user.email, name: user.name }
    });

    return updated;
  }

  static async revokeAmbassador(adminId: string, userId: string): Promise<any> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        role: UserRole.USER,
        status: UserStatus.ACTIVE
      }
    });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_REVOKED_AMBASSADOR,
      entityType: 'User',
      entityId: userId,
      metadata: { email: user.email }
    });

    return updated;
  }

  static async getAllPosts(query: any): Promise<any> {
    const page = Math.max(1, parseInt(query.page as any) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit as any) || 20));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.status) where.status = query.status;
    if (query.type) where.type = query.type;
    if (query.search) {
      where.OR = [
        { title: { contains: query.search } },
        { organizer: { contains: query.search } }
      ];
    }

    const [total, posts] = await Promise.all([
      prisma.discoveryPost.count({ where }),
      prisma.discoveryPost.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          category: true,
          submittedBy: { select: { id: true, name: true, email: true } },
          verification: {
            include: {
              ambassador: { select: { id: true, name: true, email: true } }
            }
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
        deadline: p.deadline ? p.deadline.toISOString() : null
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
  }

  static async overridePostStatus(
    adminId: string,
    postId: string,
    data: { status: PostStatus; reason?: string }
  ): Promise<any> {
    const post = await prisma.discoveryPost.findUnique({ where: { id: postId } });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');

    const updated = await prisma.discoveryPost.update({
      where: { id: postId },
      data: {
        status: data.status,
        ...(data.status === PostStatus.APPROVED ? { publishedAt: new Date() } : {})
      }
    });

    await prisma.submissionReview.create({
      data: {
        postId,
        reviewerId: adminId,
        action: 'ADMIN_OVERRIDE',
        comments: `Admin status override to ${data.status}. Reason: ${data.reason || 'Platform administrative action'}`
      }
    });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_OVERRODE_POST_STATUS,
      entityType: 'DiscoveryPost',
      entityId: postId,
      metadata: { previousStatus: post.status, newStatus: data.status, reason: data.reason }
    });

    return updated;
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

  static async resolveReport(
    adminId: string,
    reportId: string,
    data: { status: ReportStatus; actionTaken?: string }
  ): Promise<any> {
    const report = await prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');

    const updated = await prisma.report.update({
      where: { id: reportId },
      data: {
        status: data.status,
        resolvedById: adminId,
        resolvedAt: new Date()
      }
    });

    await logAuditEvent({
      actorId: adminId,
      action: AuditAction.ADMIN_RESOLVED_REPORT,
      entityType: 'Report',
      entityId: reportId,
      metadata: { status: data.status, actionTaken: data.actionTaken }
    });

    return updated;
  }
}
