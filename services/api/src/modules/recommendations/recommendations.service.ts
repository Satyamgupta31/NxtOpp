import { prisma } from '../../lib/prisma';
import { AppError } from '../../middleware/error';
import { PostsService } from '../posts/posts.service';
import {
  PostStatus,
  RecommendationFeedResponse,
  QueryRecommendationsDto
} from '@nxtopp/shared';
import {
  rankAndDiversifyCandidates,
  StudentProfileSummary
} from './recommendations.engine';

export class RecommendationsService {
  static async getPersonalizedFeed(
    userId: string,
    query: QueryRecommendationsDto
  ): Promise<RecommendationFeedResponse> {
    // 1. Resolve student's profile
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: {
          include: { institution: true }
        }
      }
    });

    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const profileSummary: StudentProfileSummary | null = user.profile
      ? {
          degree: user.profile.degree,
          department: user.profile.department,
          academicYear: user.profile.academicYear,
          location: user.profile.location,
          institutionId: user.profile.institutionId,
          institutionName: user.profile.institution?.name,
          skills: JSON.parse(user.profile.skills || '[]'),
          interests: JSON.parse(user.profile.interests || '[]'),
          careerInterests: JSON.parse(user.profile.careerInterests || '[]')
        }
      : null;

    // 2. Fetch candidate opportunities (bounded to approved, non-expired opportunities)
    const now = new Date();
    const candidatePosts = await prisma.discoveryPost.findMany({
      where: {
        status: PostStatus.APPROVED,
        OR: [
          { deadline: null },
          { deadline: { gte: now } }
        ],
        AND: [
          {
            OR: [
              { expiresAt: null },
              { expiresAt: { gte: now } }
            ]
          }
        ]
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
        savedBy: { where: { userId } },
        _count: {
          select: { savedBy: true, reports: true, updateSuggestions: true }
        }
      }
    });

    const formattedCandidates = candidatePosts.map((p) => PostsService.formatPost(p, userId));

    const page = query.page || 1;
    const limit = query.limit || 10;

    const { items, total, isPersonalized } = rankAndDiversifyCandidates(
      formattedCandidates,
      profileSummary,
      page,
      limit,
      now
    );

    const totalPages = Math.ceil(total / limit);

    return {
      success: true,
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
        isPersonalized
      }
    };
  }
}

