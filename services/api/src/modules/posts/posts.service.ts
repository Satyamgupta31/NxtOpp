import { prisma } from '../../lib/prisma';
import { logAuditEvent } from '../../lib/audit';
import { createNotification } from '../../lib/notifications';
import { AppError } from '../../middleware/error';
import {
  PostStatus,
  PostType,
  PostMode,
  UserRole,
  AuditAction,
  NotificationType,
  ReportReason,
  UpdateSuggestionType,
  detectDuplicates,
  DuplicateCheckResult,
  DiscoveryPostDto
} from '@nxtopp/shared';

export class PostsService {
  static formatPost(post: any, currentUserId?: string): DiscoveryPostDto {
    const isSaved = currentUserId && post.savedBy ? post.savedBy.some((s: any) => s.userId === currentUserId) : false;

    return {
      id: post.id,
      title: post.title,
      type: post.type as PostType,
      description: post.description,
      organizer: post.organizer,
      sourceUrl: post.sourceUrl,
      sourceType: post.sourceType,
      location: post.location,
      mode: post.mode as PostMode,
      deadline: post.deadline ? post.deadline.toISOString() : null,
      eventDate: post.eventDate ? post.eventDate.toISOString() : null,
      eligibility: post.eligibility,
      tags: JSON.parse(post.tags || '[]'),
      imageUrl: post.imageUrl,
      categoryId: post.categoryId,
      category: post.category
        ? {
            id: post.category.id,
            name: post.category.name,
            slug: post.category.slug,
            icon: post.category.icon,
            description: post.category.description
          }
        : null,
      status: post.status as PostStatus,
      submittedById: post.submittedById,
      submittedBy: post.submittedBy
        ? {
            id: post.submittedBy.id,
            name: post.submittedBy.name,
            email: post.submittedBy.email
          }
        : undefined,
      createdAt: post.createdAt.toISOString(),
      updatedAt: post.updatedAt.toISOString(),
      publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
      expiresAt: post.expiresAt ? post.expiresAt.toISOString() : null,
      isFeatured: Boolean(post.isFeatured),
      verification: post.verification
        ? {
            id: post.verification.id,
            postId: post.verification.postId,
            ambassadorId: post.verification.ambassadorId,
            ambassador: post.verification.ambassador
              ? {
                  id: post.verification.ambassador.id,
                  name: post.verification.ambassador.name,
                  email: post.verification.ambassador.email,
                  profile: post.verification.ambassador.profile
                    ? {
                        institution: post.verification.ambassador.profile.institution
                          ? { name: post.verification.ambassador.profile.institution.name }
                          : null
                      }
                    : null
                }
              : undefined,
            status: post.verification.status,
            notes: post.verification.notes,
            checklist: post.verification.checklist ? JSON.parse(post.verification.checklist) : null,
            verifiedAt: post.verification.verifiedAt.toISOString(),
            lastCheckedAt: post.verification.lastCheckedAt.toISOString()
          }
        : null,
      reviews: post.reviews
        ? post.reviews.map((r: any) => ({
            id: r.id,
            postId: r.postId,
            reviewerId: r.reviewerId,
            reviewer: r.reviewer
              ? {
                  id: r.reviewer.id,
                  name: r.reviewer.name,
                  role: r.reviewer.role as UserRole
                }
              : undefined,
            action: r.action,
            comments: r.comments,
            createdAt: r.createdAt.toISOString()
          }))
        : undefined,
      _count: post._count
        ? {
            savedBy: post._count.savedBy,
            reports: post._count.reports,
            updateSuggestions: post._count.updateSuggestions
          }
        : undefined,
      isSaved
    };
  }

  static async preflightDuplicateCheck(data: {
    title: string;
    organizer: string;
    sourceUrl: string;
    deadline?: string | null;
    excludePostId?: string;
  }): Promise<DuplicateCheckResult> {
    const existingPosts = await prisma.discoveryPost.findMany({
      select: {
        id: true,
        title: true,
        organizer: true,
        sourceUrl: true,
        deadline: true,
        status: true
      }
    });

    return detectDuplicates(
      {
        title: data.title,
        organizer: data.organizer,
        sourceUrl: data.sourceUrl,
        deadline: data.deadline ? new Date(data.deadline) : null,
        excludePostId: data.excludePostId
      },
      existingPosts as any
    );
  }

  static async submitPost(
    userId: string,
    data: any
  ): Promise<{ post: DiscoveryPostDto; duplicateWarning?: DuplicateCheckResult }> {
    const duplicateCheck = await this.preflightDuplicateCheck({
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
        sourceType: data.sourceType || 'COMMUNITY_SUBMISSION',
        location: data.location?.trim() || null,
        mode: data.mode || PostMode.ONLINE,
        deadline: data.deadline ? new Date(data.deadline) : null,
        eventDate: data.eventDate ? new Date(data.eventDate) : null,
        eligibility: data.eligibility?.trim() || null,
        tags: JSON.stringify(data.tags || []),
        imageUrl: data.imageUrl || null,
        categoryId: data.categoryId || null,
        status: PostStatus.PENDING_REVIEW,
        submittedById: userId
      },
      include: {
        category: true,
        submittedBy: { select: { id: true, name: true, email: true } }
      }
    });

    await logAuditEvent({
      actorId: userId,
      action: AuditAction.USER_SUBMITTED_POST,
      entityType: 'DiscoveryPost',
      entityId: post.id,
      metadata: {
        title: post.title,
        type: post.type,
        hasDuplicateWarning: duplicateCheck.hasDuplicateWarning
      }
    });

    return {
      post: this.formatPost(post, userId),
      duplicateWarning: duplicateCheck.hasDuplicateWarning ? duplicateCheck : undefined
    };
  }

  static async updateSubmission(
    userId: string,
    postId: string,
    data: any,
    userRole: UserRole
  ): Promise<DiscoveryPostDto> {
    const post = await prisma.discoveryPost.findUnique({
      where: { id: postId }
    });

    if (!post) {
      throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');
    }

    if (userRole === UserRole.USER) {
      if (post.submittedById !== userId) {
        throw new AppError(403, 'FORBIDDEN', 'You can only edit your own submissions');
      }
      if (
        post.status !== PostStatus.DRAFT &&
        post.status !== PostStatus.CHANGES_REQUESTED &&
        post.status !== PostStatus.PENDING_REVIEW
      ) {
        throw new AppError(400, 'CANNOT_EDIT_POST', 'Published or rejected posts cannot be edited directly. Suggest an update instead.');
      }
    }

    const newStatus =
      post.status === PostStatus.CHANGES_REQUESTED ? PostStatus.PENDING_REVIEW : data.status || post.status;

    const updated = await prisma.discoveryPost.update({
      where: { id: postId },
      data: {
        ...(data.title ? { title: data.title.trim() } : {}),
        ...(data.type ? { type: data.type } : {}),
        ...(data.description ? { description: data.description.trim() } : {}),
        ...(data.organizer ? { organizer: data.organizer.trim() } : {}),
        ...(data.sourceUrl ? { sourceUrl: data.sourceUrl.trim() } : {}),
        ...(data.sourceType !== undefined ? { sourceType: data.sourceType } : {}),
        ...(data.location !== undefined ? { location: data.location?.trim() || null } : {}),
        ...(data.mode ? { mode: data.mode } : {}),
        ...(data.deadline !== undefined ? { deadline: data.deadline ? new Date(data.deadline) : null } : {}),
        ...(data.eventDate !== undefined ? { eventDate: data.eventDate ? new Date(data.eventDate) : null } : {}),
        ...(data.eligibility !== undefined ? { eligibility: data.eligibility?.trim() || null } : {}),
        ...(data.tags ? { tags: JSON.stringify(data.tags) } : {}),
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl || null } : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId || null } : {}),
        status: newStatus
      },
      include: {
        category: true,
        submittedBy: { select: { id: true, name: true, email: true } },
        verification: {
          include: {
            ambassador: {
              select: { id: true, name: true, email: true, profile: { include: { institution: true } } }
            }
          }
        },
        reviews: {
          include: { reviewer: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    await logAuditEvent({
      actorId: userId,
      action: AuditAction.USER_UPDATED_SUBMISSION,
      entityType: 'DiscoveryPost',
      entityId: postId,
      metadata: { fields: Object.keys(data), newStatus }
    });

    return this.formatPost(updated, userId);
  }

  static async getPosts(
    query: any,
    currentUserId?: string,
    currentUserRole?: UserRole
  ): Promise<{ posts: DiscoveryPostDto[]; meta: { page: number; limit: number; total: number; totalPages: number } }> {
    const page = Math.max(1, parseInt(query.page as any) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit as any) || 12));
    const skip = (page - 1) * limit;

    const where: any = {};

    if (currentUserRole === UserRole.ADMIN || currentUserRole === UserRole.AMBASSADOR) {
      if (query.status) {
        where.status = query.status;
      } else {
        where.status = PostStatus.APPROVED;
      }
    } else {
      where.status = PostStatus.APPROVED;
    }

    if (query.type) where.type = query.type;
    if (query.mode) where.mode = query.mode;
    if (query.categoryId) where.categoryId = query.categoryId;

    if (query.location) {
      where.location = { contains: query.location };
    }

    if (query.closingSoon) {
      const now = new Date();
      const in14Days = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      where.deadline = {
        gte: now,
        lte: in14Days
      };
    }

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      where.AND = [
        {
          OR: [
            { title: { contains: term } },
            { description: { contains: term } },
            { organizer: { contains: term } },
            { tags: { contains: term } }
          ]
        }
      ];
    }

    let orderBy: any = { publishedAt: 'desc' };
    if (query.sortBy === 'deadline') {
      orderBy = { deadline: query.sortOrder || 'asc' };
    } else if (query.sortBy === 'latest') {
      orderBy = { createdAt: query.sortOrder || 'desc' };
    }

    const [total, posts] = await Promise.all([
      prisma.discoveryPost.count({ where }),
      prisma.discoveryPost.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          category: true,
          submittedBy: { select: { id: true, name: true, email: true } },
          verification: {
            include: {
              ambassador: {
                select: { id: true, name: true, email: true, profile: { include: { institution: true } } }
              }
            }
          },
          savedBy: currentUserId ? { where: { userId: currentUserId } } : false,
          _count: {
            select: { savedBy: true, reports: true, updateSuggestions: true }
          }
        }
      })
    ]);

    return {
      posts: posts.map((p) => this.formatPost(p, currentUserId)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  static async getPostById(
    postId: string,
    currentUserId?: string,
    currentUserRole?: UserRole
  ): Promise<DiscoveryPostDto> {
    const post = await prisma.discoveryPost.findUnique({
      where: { id: postId },
      include: {
        category: true,
        submittedBy: { select: { id: true, name: true, email: true } },
        verification: {
          include: {
            ambassador: {
              select: { id: true, name: true, email: true, profile: { include: { institution: true } } }
            }
          }
        },
        reviews: {
          include: { reviewer: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'desc' }
        },
        savedBy: currentUserId ? { where: { userId: currentUserId } } : false,
        _count: {
          select: { savedBy: true, reports: true, updateSuggestions: true }
        }
      }
    });

    if (!post) {
      throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');
    }

    const isAuthor = currentUserId === post.submittedById;
    const isModerator = currentUserRole === UserRole.AMBASSADOR || currentUserRole === UserRole.ADMIN;

    if (post.status !== PostStatus.APPROVED && !isAuthor && !isModerator) {
      throw new AppError(403, 'POST_NOT_PUBLIC', 'This discovery post is currently under review or not public');
    }

    return this.formatPost(post, currentUserId);
  }

  static async savePost(userId: string, postId: string): Promise<void> {
    const post = await prisma.discoveryPost.findUnique({
      where: { id: postId }
    });

    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');

    await prisma.savedPost.upsert({
      where: { userId_postId: { userId, postId } },
      create: { userId, postId },
      update: {}
    });
  }

  static async unsavePost(userId: string, postId: string): Promise<void> {
    try {
      await prisma.savedPost.delete({
        where: { userId_postId: { userId, postId } }
      });
    } catch {
      // Ignore if not previously saved
    }
  }

  static async createReport(
    userId: string,
    postId: string,
    data: { reason: ReportReason; description: string }
  ): Promise<any> {
    return prisma.$transaction(async (tx) => {
      const post = await tx.discoveryPost.findUnique({ where: { id: postId } });
      if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');

      const report = await tx.report.create({
        data: {
          postId,
          reportedById: userId,
          reason: data.reason,
          description: data.description.trim()
        }
      });

      await logAuditEvent(
        {
          actorId: userId,
          action: AuditAction.USER_REPORTED_POST,
          entityType: 'Report',
          entityId: report.id,
          metadata: { postId, reason: data.reason }
        },
        tx
      );

      return report;
    });
  }

  static async suggestUpdate(
    userId: string,
    postId: string,
    data: { type: UpdateSuggestionType; description: string; proposedChanges?: any }
  ): Promise<any> {
    const post = await prisma.discoveryPost.findUnique({ where: { id: postId } });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Discovery post not found');

    const suggestion = await prisma.updateSuggestion.create({
      data: {
        postId,
        submittedById: userId,
        type: data.type,
        description: data.description.trim(),
        proposedChanges: data.proposedChanges ? JSON.stringify(data.proposedChanges) : null
      }
    });

    await logAuditEvent({
      actorId: userId,
      action: AuditAction.USER_SUGGESTED_UPDATE,
      entityType: 'UpdateSuggestion',
      entityId: suggestion.id,
      metadata: { postId, type: data.type }
    });

    return suggestion;
  }

  static checkDuplicate = PostsService.preflightDuplicateCheck;
  static createPost = PostsService.submitPost;
  static updatePost = PostsService.updateSubmission;
  static reportPost = PostsService.createReport;
}
