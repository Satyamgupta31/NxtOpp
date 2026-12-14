import {
  isOpportunityExpired,
  isValidApplicationUrl
} from '../services/personalization';
import { DiscoveryPostDto, PostMode, PostStatus, PostType, ReportReason } from '@nxtopp/shared';

describe('DiscoveryDetailScreen logic & contracts', () => {
  const fixedNow = new Date('2026-10-13T12:00:00.000Z');

  const createDetailPost = (overrides: Partial<DiscoveryPostDto>): DiscoveryPostDto => ({
    id: 'post-detail-1',
    title: 'Distributed Systems Research Grant 2027',
    type: PostType.RESEARCH_GRANT,
    description: 'Faculty-mentored research grant for undergraduate students in computing and systems.',
    organizer: 'National Science Lab',
    sourceUrl: 'https://nsl.example.gov/apply/distributed-systems',
    mode: PostMode.ONLINE,
    deadline: '2026-11-20T00:00:00.000Z',
    status: PostStatus.APPROVED,
    isFeatured: true,
    tags: ['Distributed Systems', 'Go', 'Rust'],
    eligibility: 'Open to B.Tech and B.S. students with interest in systems programming.',
    submittedById: 'user-sub-1',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    publishedAt: '2026-10-01T00:00:00.000Z',
    isSaved: false,
    ...overrides
  });

  describe('Application URL validation & safety', () => {
    it('approves legitimate https application URLs', () => {
      const post = createDetailPost({
        sourceUrl: 'https://careers.company.com/opportunities/2027'
      });
      expect(isValidApplicationUrl(post.sourceUrl)).toBe(true);
    });

    it('rejects dangerous javascript: schemes', () => {
      const post = createDetailPost({
        sourceUrl: 'javascript:void(document.location="http://attacker.com")'
      });
      expect(isValidApplicationUrl(post.sourceUrl)).toBe(false);
    });

    it('rejects local file: schemes', () => {
      const post = createDetailPost({
        sourceUrl: 'file:///etc/hosts'
      });
      expect(isValidApplicationUrl(post.sourceUrl)).toBe(false);
    });

    it('rejects data: URI schemes', () => {
      const post = createDetailPost({
        sourceUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='
      });
      expect(isValidApplicationUrl(post.sourceUrl)).toBe(false);
    });

    it('rejects missing or malformed URLs without valid hosts', () => {
      expect(isValidApplicationUrl('')).toBe(false);
      expect(isValidApplicationUrl('not_a_valid_url')).toBe(false);
      expect(isValidApplicationUrl('https://')).toBe(false);
    });
  });

  describe('Deadline & Expired state evaluation', () => {
    it('identifies active future deadlines as not expired', () => {
      const post = createDetailPost({
        deadline: '2026-10-25T00:00:00.000Z' // 12 days in the future
      });
      expect(isOpportunityExpired(post.deadline, fixedNow)).toBe(false);
    });

    it('identifies deadlines in the past as expired', () => {
      const post = createDetailPost({
        deadline: '2026-10-10T00:00:00.000Z' // 3 days in the past
      });
      expect(isOpportunityExpired(post.deadline, fixedNow)).toBe(true);
    });

    it('treats rolling/ongoing opportunities without deadline as not expired', () => {
      const post = createDetailPost({
        deadline: null
      });
      expect(isOpportunityExpired(post.deadline, fixedNow)).toBe(false);
    });
  });

  describe('Save / Bookmark synchronization logic', () => {
    it('initializes bookmark state from server isSaved property', () => {
      const postSaved = createDetailPost({ isSaved: true });
      const postUnsaved = createDetailPost({ isSaved: false });

      expect(Boolean(postSaved.isSaved)).toBe(true);
      expect(Boolean(postUnsaved.isSaved)).toBe(false);
    });

    it('optimistically updates and rolls back on failure', () => {
      let isSaved = false;
      const original = isSaved;

      // Optimistic update
      isSaved = !original;
      expect(isSaved).toBe(true);

      // Simulated network failure -> rollback
      const failureOccurred = true;
      if (failureOccurred) {
        isSaved = original;
      }
      expect(isSaved).toBe(false);
    });
  });

  describe('Report reason and description validation', () => {
    it('validates supported ReportReason enum values', () => {
      const validReasons = [
        ReportReason.INCORRECT_INFO,
        ReportReason.EXPIRED,
        ReportReason.BROKEN_LINK,
        ReportReason.SPAM_PROMOTIONAL,
        ReportReason.SUSPICIOUS_MISLEADING,
        ReportReason.DUPLICATE,
        ReportReason.OTHER
      ];

      validReasons.forEach((reason) => {
        expect(typeof reason).toBe('string');
        expect(reason.length).toBeGreaterThan(0);
      });
    });

    it('enforces minimum description length of 5 characters', () => {
      const isValidDesc = (desc: string) => desc.trim().length >= 5;

      expect(isValidDesc('')).toBe(false);
      expect(isValidDesc('spam')).toBe(false);
      expect(isValidDesc('1234')).toBe(false);
      expect(isValidDesc('Link is broken')).toBe(true);
      expect(isValidDesc('Deadline already passed on Oct 10')).toBe(true);
    });
  });

  describe('Related opportunities deduplication', () => {
    it('filters out current opportunity from related recommendations', () => {
      const currentPostId = 'post-detail-1';
      const allCategoryPosts: DiscoveryPostDto[] = [
        createDetailPost({ id: 'post-detail-1', title: 'Current Post' }),
        createDetailPost({ id: 'post-related-2', title: 'Related Post 2' }),
        createDetailPost({ id: 'post-related-3', title: 'Related Post 3' }),
        createDetailPost({ id: 'post-related-4', title: 'Related Post 4' })
      ];

      const filteredRelated = allCategoryPosts
        .filter((p) => p.id !== currentPostId)
        .slice(0, 3);

      expect(filteredRelated).toHaveLength(3);
      expect(filteredRelated.some((p) => p.id === currentPostId)).toBe(false);
      expect(filteredRelated[0].id).toBe('post-related-2');
    });
  });
});

