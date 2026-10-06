import { prisma } from '../../lib/prisma';
import { logAuditEvent } from '../../lib/audit';
import { createNotification } from '../../lib/notifications';
import { AppError } from '../../middleware/error';
import { PostsService } from '../posts/posts.service';
import {
  PostStatus,
  ReviewAction,
  AuditAction,
  NotificationType,
  detectDuplicates
} from '@nxtopp/shared';

export class AmbassadorService {
  static async getReviewQueue(): Promise<any[]> {
    const pendingPosts = await prisma.discoveryPost.findMany({
      where: {
        status: { in: [PostStatus.PENDING_REVIEW, PostStatus.CHANGES_REQUESTED] }
      },
      include: {
        category: true,
        submittedBy: {
          select: {
            id: true,
            name: true,
            email: true,
            profile: { include: { institution: true } }
          }
        },
        reviews: {
          include: { reviewer: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { createdAt: 'asc' }
    });

    const allApprovedPosts = await prisma.discoveryPost.findMany({
      where: { status: PostStatus.APPROVED },
      select: { id: true, title: true, organizer: true, sourceUrl: true, deadline: true, status: true }
    });

    return pendingPosts.map((post) => {
      const duplicateCandidates = detectDuplicates(
        {
          title: post.title,
          organizer: post.organizer,
          sourceUrl: post.sourceUrl,
          deadline: post.deadline,
          excludePostId: post.id
        },
        allApprovedPosts as any
      );

      return {
        ...PostsService.formatPost(post),
        duplicateMatches: duplicateCandidates.candidates,
        hasDuplicateWarning: duplicateCandidates.hasDuplicateWarning
      };
    });
  }

  static async getSubmissionDetails(postId: string): Promise<any> {
    const post = await prisma.discoveryPost.findUnique({
      where: { id: postId },
      include: {
        category: true,
        submittedBy: {
          select: {
            id: true,
            name: true,
            email: true,
            profile: { include: { institution: true } }
          }
        },
        reviews: {
          include: { reviewer: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'desc' }
        },
        verification: true
      }
    });

    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Submission not found');

    const allApprovedPosts = await prisma.discoveryPost.findMany({
      where: { status: PostStatus.APPROVED },
      select: { id: true, title: true, organizer: true, sourceUrl: true, deadline: true, status: true }
    });

    const duplicateCandidates = detectDuplicates(
      {
        title: post.title,
        organizer: post.organizer,
        sourceUrl: post.sourceUrl,
        deadline: post.deadline,
        excludePostId: post.id
      },
      allApprovedPosts as any
    );

    return {
      ...PostsService.formatPost(post),
      duplicateMatches: duplicateCandidates.candidates,
      hasDuplicateWarning: duplicateCandidates.hasDuplicateWarning
    };
  }

  static async approveSubmission(
    ambassadorId: string,
    postId: string,
    data: { notes?: string; checklist?: any }
  ): Promise<any> {
    const post = await prisma.discoveryPost.findUnique({
      where: { id: postId },
      include: { submittedBy: true }
    });

    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Submission not found');

    const now = new Date();

    const updatedPost = await prisma.discoveryPost.update({
      where: { id: postId },
      data: {
        status: PostStatus.APPROVED,
        publishedAt: now,
        expiresAt: post.deadline || null
      }
    });

    await prisma.verification.upsert({
      where: { postId },
      create: {
        postId,
        ambassadorId,
        status: PostStatus.APPROVED,
        notes: data.notes || 'Verified by authorized Ambassador',
        checklist: data.checklist ? JSON.stringify(data.checklist) : null,
        verifiedAt: now,
        lastCheckedAt: now
      },
      update: {
        ambassadorId,
        status: PostStatus.APPROVED,
        notes: data.notes || 'Verified by authorized Ambassador',
        checklist: data.checklist ? JSON.stringify(data.checklist) : null,
        verifiedAt: now,
        lastCheckedAt: now
      }
    });

    await prisma.submissionReview.create({
      data: {
        postId,
        reviewerId: ambassadorId,
        action: ReviewAction.APPROVE,
        comments: data.notes || 'Approved and published to discovery platform.'
      }
    });

    await createNotification({
      userId: post.submittedById,
      type: NotificationType.SUBMISSION_APPROVED,
      title: 'Your Discovery is Live! 🎉',
      message: `"${post.title}" has been verified and published for students.`,
      link: `/discoveries/${post.id}`
    });

    await logAuditEvent({
      actorId: ambassadorId,
      action: AuditAction.AMBASSADOR_APPROVED_POST,
      entityType: 'DiscoveryPost',
      entityId: postId,
      metadata: { title: post.title, notes: data.notes }
    });

    return updatedPost;
  }

  static async rejectSubmission(
    ambassadorId: string,
    postId: string,
    data: { comments: string }
  ): Promise<any> {
    if (!data.comments || !data.comments.trim()) {
      throw new AppError(400, 'COMMENTS_REQUIRED', 'Please provide a clear rejection reason.');
    }

    const post = await prisma.discoveryPost.findUnique({
      where: { id: postId },
      include: { submittedBy: true }
    });

    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Submission not found');

    const updatedPost = await prisma.discoveryPost.update({
      where: { id: postId },
      data: { status: PostStatus.REJECTED }
    });

    await prisma.submissionReview.create({
      data: {
        postId,
        reviewerId: ambassadorId,
        action: ReviewAction.REJECT,
        comments: data.comments.trim()
      }
    });

    await createNotification({
      userId: post.submittedById,
      type: NotificationType.SUBMISSION_REJECTED,
      title: 'Submission Status Update',
      message: `Your submission "${post.title}" was not approved. Reason: ${data.comments}`,
      link: `/contributions`
    });

    await logAuditEvent({
      actorId: ambassadorId,
      action: AuditAction.AMBASSADOR_REJECTED_POST,
      entityType: 'DiscoveryPost',
      entityId: postId,
      metadata: { title: post.title, reason: data.comments }
    });

    return updatedPost;
  }

  static async requestChanges(
    ambassadorId: string,
    postId: string,
    data: { comments: string }
  ): Promise<any> {
    if (!data.comments || !data.comments.trim()) {
      throw new AppError(400, 'COMMENTS_REQUIRED', 'Please specify what changes are required.');
    }

    const post = await prisma.discoveryPost.findUnique({
      where: { id: postId }
    });

    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Submission not found');

    const updatedPost = await prisma.discoveryPost.update({
      where: { id: postId },
      data: { status: PostStatus.CHANGES_REQUESTED }
    });

    await prisma.submissionReview.create({
      data: {
        postId,
        reviewerId: ambassadorId,
        action: ReviewAction.REQUEST_CHANGES,
        comments: data.comments.trim()
      }
    });

    await createNotification({
      userId: post.submittedById,
      type: NotificationType.CHANGES_REQUESTED,
      title: 'Changes Requested on Submission 📝',
      message: `Ambassador requested changes for "${post.title}": ${data.comments}`,
      link: `/contributions`
    });

    await logAuditEvent({
      actorId: ambassadorId,
      action: AuditAction.AMBASSADOR_REQUESTED_CHANGES,
      entityType: 'DiscoveryPost',
      entityId: postId,
      metadata: { title: post.title, feedback: data.comments }
    });

    return updatedPost;
  }

  static async getUpdateRequests(): Promise<any[]> {
    const updates = await prisma.updateSuggestion.findMany({
      include: {
        post: {
          select: { id: true, title: true, organizer: true, sourceUrl: true, deadline: true, status: true }
        },
        submittedBy: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return updates.map((u) => ({
      ...u,
      proposedChanges: u.proposedChanges ? JSON.parse(u.proposedChanges) : null,
      createdAt: u.createdAt.toISOString(),
      reviewedAt: u.reviewedAt ? u.reviewedAt.toISOString() : null
    }));
  }

  static async reviewUpdateSuggestion(
    ambassadorId: string,
    suggestionId: string,
    data: { status: 'APPROVED' | 'REJECTED'; applyChanges?: boolean; updatedFields?: any }
  ): Promise<any> {
    const suggestion = await prisma.updateSuggestion.findUnique({
      where: { id: suggestionId },
      include: { post: true }
    });

    if (!suggestion) throw new AppError(404, 'SUGGESTION_NOT_FOUND', 'Update suggestion not found');

    const now = new Date();

    const updatedSuggestion = await prisma.updateSuggestion.update({
      where: { id: suggestionId },
      data: {
        status: data.status,
        reviewedById: ambassadorId,
        reviewedAt: now
      }
    });

    if (data.status === 'APPROVED' && data.applyChanges && data.updatedFields) {
      const { deadline, eventDate, eligibility, location, mode, description } = data.updatedFields;

      await prisma.discoveryPost.update({
        where: { id: suggestion.postId },
        data: {
          ...(deadline ? { deadline: new Date(deadline) } : {}),
          ...(eventDate ? { eventDate: new Date(eventDate) } : {}),
          ...(eligibility ? { eligibility } : {}),
          ...(location ? { location } : {}),
          ...(mode ? { mode } : {}),
          ...(description ? { description } : {})
        }
      });

      await prisma.verification.updateMany({
        where: { postId: suggestion.postId },
        data: { lastCheckedAt: now }
      });
    }

    await createNotification({
      userId: suggestion.submittedById,
      type: data.status === 'APPROVED' ? NotificationType.UPDATE_APPROVED : NotificationType.UPDATE_REJECTED,
      title: data.status === 'APPROVED' ? 'Update Suggestion Accepted 👍' : 'Update Suggestion Reviewed',
      message: `Your suggested update on "${suggestion.post.title}" was ${data.status.toLowerCase()}.`,
      link: `/discoveries/${suggestion.postId}`
    });

    await logAuditEvent({
      actorId: ambassadorId,
      action: AuditAction.AMBASSADOR_REVIEWED_UPDATE,
      entityType: 'UpdateSuggestion',
      entityId: suggestionId,
      metadata: { status: data.status, postId: suggestion.postId }
    });

    return updatedSuggestion;
  }

  static async getReports(): Promise<any[]> {
    const reports = await prisma.report.findMany({
      include: {
        post: {
          select: { id: true, title: true, organizer: true, sourceUrl: true, status: true }
        },
        reportedBy: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return reports.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null
    }));
  }

  static async getMyReviews(ambassadorId: string): Promise<any> {
    const [reviews, stats] = await Promise.all([
      prisma.submissionReview.findMany({
        where: { reviewerId: ambassadorId },
        include: {
          post: {
            select: { id: true, title: true, type: true, status: true, organizer: true, publishedAt: true }
          }
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.verification.count({
        where: { ambassadorId }
      })
    ]);

    return {
      totalVerifications: stats,
      reviews: reviews.map((r) => ({
        id: r.id,
        postId: r.postId,
        action: r.action,
        comments: r.comments,
        createdAt: r.createdAt.toISOString(),
        post: r.post
      }))
    };
  }
}
