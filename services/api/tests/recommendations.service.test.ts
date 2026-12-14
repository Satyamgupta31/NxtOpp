const mockPrismaUser = {
  findUnique: jest.fn()
};
const mockPrismaDiscoveryPost = {
  findMany: jest.fn()
};

jest.mock('../src/lib/prisma', () => ({
  prisma: {
    user: mockPrismaUser,
    discoveryPost: mockPrismaDiscoveryPost
  }
}));

import { RecommendationsService } from '../src/modules/recommendations/recommendations.service';
import { PostMode, PostStatus, PostType } from '@nxtopp/shared';

describe('RecommendationsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const studentUser1 = {
    id: 'student-cs-1',
    name: 'CS Student',
    email: 'cs@example.com',
    profile: {
      degree: 'B.Tech',
      department: 'Computer Science',
      academicYear: '3rd Year',
      location: 'Bengaluru, India',
      institutionId: 'inst-1',
      institution: { name: 'Tech Institute' },
      skills: JSON.stringify(['TypeScript', 'Python']),
      interests: JSON.stringify(['Internships']),
      careerInterests: JSON.stringify(['Software Engineering', 'Mode: ONLINE'])
    }
  };

  const studentUser2 = {
    id: 'student-bio-2',
    name: 'Bio Student',
    email: 'bio@example.com',
    profile: {
      degree: 'B.Sc',
      department: 'Biotechnology',
      academicYear: '2nd Year',
      location: 'Delhi, India',
      institutionId: 'inst-2',
      institution: { name: 'Science University' },
      skills: JSON.stringify(['Bioinformatics', 'Genomics']),
      interests: JSON.stringify(['Research & Grants']),
      careerInterests: JSON.stringify(['Life Sciences Research', 'Mode: IN_PERSON'])
    }
  };

  const candidatePosts = [
    {
      id: 'post-cs-intern',
      title: 'Full Stack TypeScript Internship',
      type: PostType.INTERNSHIP,
      description: 'Work on TypeScript and Python backends.',
      organizer: 'TechCorp',
      sourceUrl: 'https://example.com/apply-cs',
      mode: PostMode.ONLINE,
      deadline: new Date('2026-11-01T00:00:00.000Z'),
      status: PostStatus.APPROVED,
      isFeatured: true,
      tags: JSON.stringify(['TypeScript', 'Python']),
      createdAt: new Date('2026-10-01T00:00:00.000Z'),
      updatedAt: new Date('2026-10-01T00:00:00.000Z'),
      publishedAt: new Date('2026-10-01T00:00:00.000Z'),
      category: { id: 'c1', name: 'Internships', slug: 'internships' },
      submittedBy: { id: 'admin-1', name: 'Admin', email: 'admin@nxtopp.org' },
      savedBy: [],
      _count: { savedBy: 10, reports: 0, updateSuggestions: 0 }
    },
    {
      id: 'post-bio-grant',
      title: 'Genomics Research Fellowship',
      type: PostType.RESEARCH_GRANT,
      description: 'Laboratory grant for biotechnology and genomics students.',
      organizer: 'BioLab Foundation',
      sourceUrl: 'https://example.com/apply-bio',
      mode: PostMode.IN_PERSON,
      deadline: new Date('2026-11-15T00:00:00.000Z'),
      status: PostStatus.APPROVED,
      isFeatured: false,
      tags: JSON.stringify(['Genomics', 'Bioinformatics']),
      createdAt: new Date('2026-10-02T00:00:00.000Z'),
      updatedAt: new Date('2026-10-02T00:00:00.000Z'),
      publishedAt: new Date('2026-10-02T00:00:00.000Z'),
      category: { id: 'c2', name: 'Research & Grants', slug: 'research-grants' },
      submittedBy: { id: 'admin-1', name: 'Admin', email: 'admin@nxtopp.org' },
      savedBy: [],
      _count: { savedBy: 5, reports: 0, updateSuggestions: 0 }
    }
  ];

  it('isolates recommendations according to authenticated user profile', async () => {
    // 1. Query for student 1 (CS Student)
    mockPrismaUser.findUnique.mockResolvedValueOnce(studentUser1);
    mockPrismaDiscoveryPost.findMany.mockResolvedValueOnce(candidatePosts);

    const resultCs = await RecommendationsService.getPersonalizedFeed(studentUser1.id, {
      page: 1,
      limit: 10
    });

    expect(resultCs.success).toBe(true);
    expect(resultCs.meta.isPersonalized).toBe(true);
    expect(resultCs.data[0].post.id).toBe('post-cs-intern');
    expect(resultCs.data[0].matchReasons.some((r) => r.reason.includes('TypeScript'))).toBe(true);

    // 2. Query for student 2 (Bio Student)
    mockPrismaUser.findUnique.mockResolvedValueOnce(studentUser2);
    mockPrismaDiscoveryPost.findMany.mockResolvedValueOnce(candidatePosts);

    const resultBio = await RecommendationsService.getPersonalizedFeed(studentUser2.id, {
      page: 1,
      limit: 10
    });

    expect(resultBio.success).toBe(true);
    expect(resultBio.meta.isPersonalized).toBe(true);
    expect(resultBio.data[0].post.id).toBe('post-bio-grant');
    expect(resultBio.data[0].matchReasons.some((r) => r.reason.includes('Genomics'))).toBe(true);
  });

  it('returns isPersonalized false and general discovery for incomplete profiles', async () => {
    const incompleteUser = {
      id: 'incomplete-user',
      name: 'New Student',
      email: 'new@example.com',
      profile: null
    };

    mockPrismaUser.findUnique.mockResolvedValueOnce(incompleteUser);
    mockPrismaDiscoveryPost.findMany.mockResolvedValueOnce(candidatePosts);

    const result = await RecommendationsService.getPersonalizedFeed(incompleteUser.id, {
      page: 1,
      limit: 10
    });

    expect(result.success).toBe(true);
    expect(result.meta.isPersonalized).toBe(false);
    expect(result.data.length).toBe(2);
    expect(result.data[0].matchReasons[0].reason).toContain('Featured opportunity on NxtOpp');
  });

  it('throws 404 when user is not found in database', async () => {
    mockPrismaUser.findUnique.mockResolvedValueOnce(null);

    await expect(
      RecommendationsService.getPersonalizedFeed('unknown-id', { page: 1, limit: 10 })
    ).rejects.toThrow('User not found');
  });

  it('queries the complete active candidate set instead of silently capping ranking input', async () => {
    mockPrismaUser.findUnique.mockResolvedValueOnce(studentUser1);
    mockPrismaDiscoveryPost.findMany.mockResolvedValueOnce(candidatePosts);

    await RecommendationsService.getPersonalizedFeed(studentUser1.id, { page: 1, limit: 10 });

    const query = mockPrismaDiscoveryPost.findMany.mock.calls[0][0];
    expect(query.take).toBeUndefined();
    expect(query.where.status).toBe(PostStatus.APPROVED);
    expect(query.where.AND[0].OR).toEqual([
      { expiresAt: null },
      expect.objectContaining({ expiresAt: expect.any(Object) })
    ]);
  });
});
