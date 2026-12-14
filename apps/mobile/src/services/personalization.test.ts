import {
  scoreOpportunityForStudent,
  getPersonalizedRecommendations,
  getClosingSoonOpportunities,
  formatUrgencyLabel,
  isOpportunityExpired,
  isValidApplicationUrl
} from './personalization';
import { DiscoveryPostDto, PostType, PostStatus, ProfileDto } from '@nxtopp/shared';

describe('personalization service', () => {
  const baseProfile: ProfileDto = {
    id: 'prof-1',
    userId: 'user-1',
    degree: 'B.Tech',
    department: 'Computer Science',
    academicYear: '3rd Year',
    location: 'Bengaluru, India',
    skills: ['TypeScript', 'Python', 'React'],
    interests: ['Internships', 'Hackathons'],
    careerInterests: ['Software Engineering', 'Mode: Remote', 'Goal: Industry Internship'],
    bio: 'CS Student'
  };

  const createPost = (overrides: Partial<DiscoveryPostDto>): DiscoveryPostDto => ({
    id: 'post-default',
    title: 'Software Engineering Summer Internship',
    description: 'Looking for a TypeScript and Python intern to join our engineering team.',
    type: PostType.INTERNSHIP,
    status: PostStatus.APPROVED,
    organizer: 'TechCorp Labs',
    sourceUrl: 'https://techcorp.example/jobs',
    mode: 'ONLINE' as any,
    deadline: '2026-11-15T23:59:59.000Z',
    isFeatured: false,
    tags: ['TypeScript', 'Python', 'Web'],
    submittedById: 'user-sub-1',
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    publishedAt: '2026-10-01T12:00:00.000Z',
    ...overrides
  });

  describe('scoreOpportunityForStudent', () => {
    it('returns score 0 and empty matchReasons when profile is null', () => {
      const post = createPost({});
      const result = scoreOpportunityForStudent(post, null);
      expect(result.score).toBe(0);
      expect(result.matchReasons).toEqual([]);
      expect(result.post).toBe(post);
    });

    it('scores interest match via opportunity type keywords', () => {
      const post = createPost({
        type: PostType.INTERNSHIP,
        title: 'Hardware Research Role',
        description: 'Analog circuits and semiconductor physics',
        tags: ['VHDL'],
        organizer: 'ChipLab'
      });
      const profile: ProfileDto = {
        ...baseProfile,
        skills: [],
        department: 'Physics',
        careerInterests: [],
        interests: ['Internships']
      };

      const result = scoreOpportunityForStudent(post, profile);
      expect(result.score).toBeGreaterThanOrEqual(4);
      expect(result.matchReasons).toContain('Matches interest: Internships');
    });

    it('scores skill matches and records up to 2 skill match reasons', () => {
      const post = createPost({
        type: PostType.CONFERENCE,
        title: 'Modern Developer Summit',
        description: 'Featuring deep dives in TypeScript, Python, and React Native ecosystem.',
        tags: ['TypeScript', 'Python', 'React']
      });

      const result = scoreOpportunityForStudent(post, baseProfile);
      // TypeScript (2) + Python (2) + React (2) = 6 from skills
      const skillReasons = result.matchReasons.filter((r) => r.startsWith('Uses skill:'));
      expect(skillReasons.length).toBeLessThanOrEqual(2);
      expect(result.score).toBeGreaterThan(0);
    });

    it('scores career interest matches ignoring Mode: and Goal: prefixes', () => {
      const post = createPost({
        type: PostType.COMPETITION,
        title: 'Software Engineering Challenge',
        description: 'Algorithm and system design competition.',
        tags: []
      });

      const result = scoreOpportunityForStudent(post, baseProfile);
      expect(result.matchReasons).toContain('Aligned with career focus: Software Engineering');
      // "Mode: Remote" and "Goal: Industry Internship" should not be treated as career keywords
      expect(result.matchReasons.some((r) => r.includes('Mode:'))).toBe(false);
      expect(result.matchReasons.some((r) => r.includes('Goal:'))).toBe(false);
    });

    it('scores department relevance when department keywords appear in opportunity content', () => {
      const post = createPost({
        title: 'Computer Science Research Symposium',
        description: 'Annual gathering of computer science student researchers',
        tags: []
      });

      const result = scoreOpportunityForStudent(post, baseProfile);
      expect(result.matchReasons).toContain('Relevant to your Computer Science studies');
    });
  });

  describe('getPersonalizedRecommendations', () => {
    it('returns original posts slice with score 0 when profile is null', () => {
      const posts = [createPost({ id: 'p1' }), createPost({ id: 'p2' })];
      const result = getPersonalizedRecommendations(posts, null, 1);
      expect(result).toHaveLength(1);
      expect(result[0].score).toBe(0);
      expect(result[0].post.id).toBe('p1');
    });

    it('ranks highly matched opportunities above non-matched opportunities', () => {
      const highMatch = createPost({
        id: 'high',
        title: 'Software Engineering Internship in TypeScript',
        type: PostType.INTERNSHIP,
        tags: ['TypeScript', 'Python']
      });

      const lowMatch = createPost({
        id: 'low',
        title: 'Classical Literature Fellowship',
        type: PostType.FELLOWSHIP,
        description: 'Study 18th century poetry and archival manuscripts.',
        tags: ['Literature', 'History']
      });

      const ranked = getPersonalizedRecommendations([lowMatch, highMatch], baseProfile);
      expect(ranked[0].post.id).toBe('high');
      expect(ranked[0].score).toBeGreaterThan(ranked[1].score);
    });

    it('breaks ties using featured status, then newest published date', () => {
      const olderFeatured = createPost({
        id: 'older-featured',
        isFeatured: true,
        publishedAt: '2026-10-01T00:00:00Z',
        type: PostType.FELLOWSHIP,
        title: 'Unrelated Fellowship A',
        description: 'Unrelated description',
        tags: []
      });

      const newerStandard = createPost({
        id: 'newer-standard',
        isFeatured: false,
        publishedAt: '2026-10-10T00:00:00Z',
        type: PostType.FELLOWSHIP,
        title: 'Unrelated Fellowship B',
        description: 'Unrelated description',
        tags: []
      });

      // Both score 0 with an empty profile
      const emptyProfile: ProfileDto = {
        ...baseProfile,
        skills: [],
        interests: [],
        careerInterests: [],
        department: null
      };

      const ranked = getPersonalizedRecommendations([newerStandard, olderFeatured], emptyProfile);
      expect(ranked[0].post.id).toBe('older-featured');
    });
  });

  describe('getClosingSoonOpportunities', () => {
    const fixedNow = new Date('2026-10-13T12:00:00.000Z');

    it('excludes opportunities with missing, invalid, or expired deadlines', () => {
      const posts: DiscoveryPostDto[] = [
        createPost({ id: 'no-deadline', deadline: null }),
        createPost({ id: 'invalid-deadline', deadline: 'not-a-date' }),
        createPost({ id: 'expired', deadline: '2026-10-12T12:00:00.000Z' }), // Yesterday
        createPost({ id: 'future-valid', deadline: '2026-10-20T12:00:00.000Z' }) // 7 days ahead
      ];

      const closingSoon = getClosingSoonOpportunities(posts, fixedNow, 30);
      expect(closingSoon.map((p) => p.id)).toEqual(['future-valid']);
    });

    it('excludes opportunities past the maxDays window', () => {
      const posts: DiscoveryPostDto[] = [
        createPost({ id: 'within-window', deadline: '2026-10-25T12:00:00.000Z' }), // 12 days
        createPost({ id: 'too-far', deadline: '2026-12-01T12:00:00.000Z' }) // 49 days
      ];

      const closingSoon = getClosingSoonOpportunities(posts, fixedNow, 30);
      expect(closingSoon.map((p) => p.id)).toEqual(['within-window']);
    });

    it('sorts opportunities in ascending order by deadline urgency', () => {
      const posts: DiscoveryPostDto[] = [
        createPost({ id: 'closes-later', deadline: '2026-10-28T12:00:00.000Z' }),
        createPost({ id: 'closes-first', deadline: '2026-10-15T12:00:00.000Z' }),
        createPost({ id: 'closes-middle', deadline: '2026-10-20T12:00:00.000Z' })
      ];

      const closingSoon = getClosingSoonOpportunities(posts, fixedNow, 30);
      expect(closingSoon.map((p) => p.id)).toEqual(['closes-first', 'closes-middle', 'closes-later']);
    });
  });

  describe('formatUrgencyLabel', () => {
    const fixedNow = new Date('2026-10-13T12:00:00.000Z');

    it('returns "Ongoing" when deadline is missing or empty', () => {
      expect(formatUrgencyLabel(null, fixedNow)).toBe('Ongoing');
      expect(formatUrgencyLabel(undefined, fixedNow)).toBe('Ongoing');
      expect(formatUrgencyLabel('', fixedNow)).toBe('Ongoing');
    });

    it('returns "Closed" when deadline has passed', () => {
      expect(formatUrgencyLabel('2026-10-12T12:00:00.000Z', fixedNow)).toBe('Closed');
      expect(formatUrgencyLabel('2026-10-13T11:59:59.000Z', fixedNow)).toBe('Closed');
    });

    it('returns "Closes tomorrow" for deadlines within 24 hours', () => {
      expect(formatUrgencyLabel('2026-10-14T10:00:00.000Z', fixedNow)).toBe('Closes tomorrow');
    });

    it('returns "Closes in X days" for deadlines up to 7 days', () => {
      expect(formatUrgencyLabel('2026-10-18T12:00:00.000Z', fixedNow)).toBe('Closes in 5 days');
    });

    it('returns "Closes in ~2 weeks" for deadlines between 8 and 14 days', () => {
      expect(formatUrgencyLabel('2026-10-25T12:00:00.000Z', fixedNow)).toBe('Closes in ~2 weeks');
    });

    it('returns "Closes in X days" for deadlines past 14 days', () => {
      expect(formatUrgencyLabel('2026-11-02T12:00:00.000Z', fixedNow)).toBe('Closes in 20 days');
    });
  });

  describe('isOpportunityExpired', () => {
    const fixedNow = new Date('2026-10-13T12:00:00.000Z');

    it('returns false when deadline is null, undefined, or empty', () => {
      expect(isOpportunityExpired(null, fixedNow)).toBe(false);
      expect(isOpportunityExpired(undefined, fixedNow)).toBe(false);
      expect(isOpportunityExpired('', fixedNow)).toBe(false);
    });

    it('returns true when deadline is in the past', () => {
      expect(isOpportunityExpired('2026-10-12T00:00:00.000Z', fixedNow)).toBe(true);
      expect(isOpportunityExpired('2026-10-13T11:59:59.000Z', fixedNow)).toBe(true);
    });

    it('returns false when deadline is in the future', () => {
      expect(isOpportunityExpired('2026-10-14T00:00:00.000Z', fixedNow)).toBe(false);
      expect(isOpportunityExpired('2026-11-01T00:00:00.000Z', fixedNow)).toBe(false);
    });
  });

  describe('isValidApplicationUrl', () => {
    it('accepts valid https and http URLs', () => {
      expect(isValidApplicationUrl('https://careers.google.com/jobs')).toBe(true);
      expect(isValidApplicationUrl('http://research.mit.edu/apply')).toBe(true);
      expect(isValidApplicationUrl('https://hackathon.org/register?ref=nxtopp')).toBe(true);
      expect(isValidApplicationUrl('https://www.zotero.org')).toBe(true);
    });

    it('rejects unsafe schemes like javascript:, file:, data:', () => {
      expect(isValidApplicationUrl('javascript:alert(1)')).toBe(false);
      expect(isValidApplicationUrl('file:///etc/passwd')).toBe(false);
      expect(isValidApplicationUrl('data:text/html,<script>')).toBe(false);
    });

    it('rejects invalid or missing URLs', () => {
      expect(isValidApplicationUrl('')).toBe(false);
      expect(isValidApplicationUrl(null)).toBe(false);
      expect(isValidApplicationUrl(undefined)).toBe(false);
      expect(isValidApplicationUrl('not-a-valid-url')).toBe(false);
      expect(isValidApplicationUrl('https://')).toBe(false);
    });
  });
});

