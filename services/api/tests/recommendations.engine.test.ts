import {
  evaluateEligibility,
  scoreCandidate,
  rankAndDiversifyCandidates,
  parseProfilePreferences,
  StudentProfileSummary
} from '../src/modules/recommendations/recommendations.engine';
import {
  DiscoveryPostDto,
  EligibilityState,
  MatchExplanationCode,
  PostMode,
  PostStatus,
  PostType
} from '@nxtopp/shared';

describe('Recommendations Engine', () => {
  const baseReferenceDate = new Date('2026-10-13T12:00:00.000Z');

  const createPost = (overrides: Partial<DiscoveryPostDto>): DiscoveryPostDto => ({
    id: 'post-1',
    title: 'Software Development Internship 2027',
    type: PostType.INTERNSHIP,
    description: 'Looking for computer science students skilled in TypeScript and Python.',
    organizer: 'Google DeepMind',
    sourceUrl: 'https://example.com/apply',
    mode: PostMode.ONLINE,
    deadline: '2026-11-01T00:00:00.000Z',
    status: PostStatus.APPROVED,
    isFeatured: false,
    tags: ['TypeScript', 'Python', 'React'],
    submittedById: 'user-sub-1',
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    publishedAt: '2026-10-01T00:00:00.000Z',
    ...overrides
  });

  const fullStudentProfile: StudentProfileSummary = {
    degree: 'B.Tech',
    department: 'Computer Science & Engineering',
    academicYear: '3rd Year',
    location: 'Bengaluru, India',
    institutionId: 'inst-1',
    skills: ['TypeScript', 'Python', 'Machine Learning'],
    interests: ['Internships', 'Hackathons'],
    careerInterests: [
      'Software Engineering',
      'Mode: ONLINE',
      'Goal: Industry Internship'
    ]
  };

  describe('Stage A: Eligibility & Validity checks', () => {
    it('rejects unapproved posts (draft, pending_review, rejected)', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const pendingPost = createPost({ status: PostStatus.PENDING_REVIEW });
      const { isValid } = evaluateEligibility(pendingPost, prefs, baseReferenceDate);
      expect(isValid).toBe(false);
    });

    it('rejects expired posts where deadline is in the past', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const expiredPost = createPost({
        deadline: '2026-10-10T00:00:00.000Z' // 3 days ago
      });
      const { isValid } = evaluateEligibility(expiredPost, prefs, baseReferenceDate);
      expect(isValid).toBe(false);
    });

    it('rejects posts where expiresAt is in the past', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const expiredPost = createPost({
        expiresAt: '2026-10-12T00:00:00.000Z'
      });
      const { isValid } = evaluateEligibility(expiredPost, prefs, baseReferenceDate);
      expect(isValid).toBe(false);
    });

    it('marks missing eligibility text as UNKNOWN rather than asserting eligibility', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({ eligibility: null });
      const { eligibilityState, isValid } = evaluateEligibility(post, prefs, baseReferenceDate);
      expect(isValid).toBe(true);
      expect(eligibilityState).toBe(EligibilityState.UNKNOWN);
    });

    it('detects INELIGIBLE state on hard education level mismatch (e.g. PhD required vs B.Tech)', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const phdPost = createPost({
        eligibility: 'PhD students only. Must be enrolled in a doctoral program in AI.'
      });
      const { eligibilityState, isValid } = evaluateEligibility(phdPost, prefs, baseReferenceDate);
      expect(isValid).toBe(false);
      expect(eligibilityState).toBe(EligibilityState.INELIGIBLE);
    });

    it('detects INELIGIBLE state on final-year requirement vs 1st-year student', () => {
      const firstYearProfile: StudentProfileSummary = {
        ...fullStudentProfile,
        academicYear: '1st Year'
      };
      const prefs = parseProfilePreferences(firstYearProfile);
      const post = createPost({
        eligibility: 'Final year only graduating seniors.'
      });
      const { eligibilityState, isValid } = evaluateEligibility(post, prefs, baseReferenceDate);
      expect(isValid).toBe(false);
      expect(eligibilityState).toBe(EligibilityState.INELIGIBLE);
    });

    it('marks UNKNOWN when criteria exists but cannot be verified with certainty (never fails closed on missing info)', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        eligibility: 'Minimum 8.0 CGPA and recommendation letter from faculty.'
      });
      const { eligibilityState, isValid } = evaluateEligibility(post, prefs, baseReferenceDate);
      expect(isValid).toBe(true);
      expect(eligibilityState).toBe(EligibilityState.UNKNOWN);
    });

    it('marks ELIGIBLE when criteria explicitly matches student degree, department, or open to all', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        eligibility: 'Open to B.Tech students in Computer Science.'
      });
      const { eligibilityState, isValid } = evaluateEligibility(post, prefs, baseReferenceDate);
      expect(isValid).toBe(true);
      expect(eligibilityState).toBe(EligibilityState.ELIGIBLE);
    });
  });

  describe('Stage B: Preference Matching & Scoring Weights', () => {
    it('scores category / opportunity type matches (+10 points)', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        type: PostType.INTERNSHIP,
        tags: [],
        description: 'Unrelated description',
        title: 'Generic Opportunity'
      });
      const scored = scoreCandidate(post, prefs, EligibilityState.ELIGIBLE, baseReferenceDate);
      expect(scored.score).toBeGreaterThanOrEqual(10);
      expect(scored.matchReasons.some((r) => r.code === MatchExplanationCode.INTEREST_MATCH)).toBe(true);
      expect(scored.matchReasons[0].reason).toContain('Matches your interest in Internships');
    });

    it('scores skill matches (+3 points each, up to 9 points) with accurate evidence-backed reason', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        type: PostType.CONFERENCE, // Not in interests
        mode: PostMode.IN_PERSON, // Not in preferred modes (which is ONLINE)
        tags: ['TypeScript', 'Python'],
        description: 'Conference details'
      });
      const scored = scoreCandidate(post, prefs, EligibilityState.UNKNOWN, baseReferenceDate);
      const skillReason = scored.matchReasons.find((r) => r.code === MatchExplanationCode.SKILL_MATCH);
      expect(skillReason).toBeDefined();
      expect(skillReason!.reason).toBe('Matches your skills in TypeScript, Python');
      expect(scored.score).toBe(6); // 2 skills * 3 points = 6
    });

    it('does not match unrelated substrings as skills', () => {
      const prefs = parseProfilePreferences({ ...fullStudentProfile, skills: ['AI'] });
      const post = createPost({
        type: PostType.CONFERENCE,
        title: 'Email and community leadership symposium',
        description: 'A discussion for student leaders.',
        tags: []
      });
      const scored = scoreCandidate(post, prefs, EligibilityState.UNKNOWN, baseReferenceDate);
      expect(scored.matchReasons.some((r) => r.code === MatchExplanationCode.SKILL_MATCH)).toBe(false);
      expect(scored.score).toBe(4); // Preferred online mode still matches independently of skills.
    });

    it('scores career focus alignment (+6 points)', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        type: PostType.COMPETITION,
        title: 'Global Software Engineering Cup',
        tags: []
      });
      const scored = scoreCandidate(post, prefs, EligibilityState.ELIGIBLE, baseReferenceDate);
      const careerReason = scored.matchReasons.find((r) => r.code === MatchExplanationCode.CAREER_ALIGNMENT);
      expect(careerReason).toBeDefined();
      expect(careerReason!.reason).toContain('Software Engineering');
      expect(scored.score).toBeGreaterThanOrEqual(6);
    });

    it('scores academic department relevance (+3 points)', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        type: PostType.CONFERENCE,
        title: 'Computer Science Research Showcase',
        tags: []
      });
      const scored = scoreCandidate(post, prefs, EligibilityState.ELIGIBLE, baseReferenceDate);
      const acadReason = scored.matchReasons.find((r) => r.code === MatchExplanationCode.ACADEMIC_RELEVANCE);
      expect(acadReason).toBeDefined();
      expect(acadReason!.reason).toContain('Computer Science & Engineering');
    });

    it('scores work mode preference (+4 points for ONLINE/remote)', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        type: PostType.CONFERENCE,
        mode: PostMode.ONLINE,
        tags: []
      });
      const scored = scoreCandidate(post, prefs, EligibilityState.ELIGIBLE, baseReferenceDate);
      const modeReason = scored.matchReasons.find((r) => r.code === MatchExplanationCode.WORK_MODE_MATCH);
      expect(modeReason).toBeDefined();
      expect(modeReason!.reason).toBe('Offered in your preferred remote format');
    });

    it('scores geographic location match (+3 points)', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        type: PostType.CONFERENCE,
        location: 'Bengaluru, India',
        tags: []
      });
      const scored = scoreCandidate(post, prefs, EligibilityState.ELIGIBLE, baseReferenceDate);
      const locReason = scored.matchReasons.find((r) => r.code === MatchExplanationCode.LOCATION_MATCH);
      expect(locReason).toBeDefined();
      expect(locReason!.reason).toContain('Bengaluru, India');
    });

    it('includes deadline urgency bonus when closing within 7 days', () => {
      const prefs = parseProfilePreferences(fullStudentProfile);
      const post = createPost({
        type: PostType.CONFERENCE,
        tags: [],
        deadline: '2026-10-18T12:00:00.000Z' // 5 days from baseReferenceDate
      });
      const scored = scoreCandidate(post, prefs, EligibilityState.ELIGIBLE, baseReferenceDate);
      const urgentReason = scored.matchReasons.find((r) => r.code === MatchExplanationCode.DEADLINE_URGENT);
      expect(urgentReason).toBeDefined();
      expect(urgentReason!.reason).toBe('Application closes in 5 days');
    });
  });

  describe('Stage C: Ranking, Diversity, and Fallback', () => {
    it('falls back honestly to general discovery when student has no profile preferences', () => {
      const emptyProfile: StudentProfileSummary = {
        skills: [],
        interests: [],
        careerInterests: [],
        department: null,
        degree: null
      };

      const candidates = [
        createPost({ id: 'p1', title: 'Opportunity A', isFeatured: false }),
        createPost({ id: 'p2', title: 'Opportunity B', isFeatured: true })
      ];

      const result = rankAndDiversifyCandidates(candidates, emptyProfile, 1, 10, baseReferenceDate);
      expect(result.isPersonalized).toBe(false);
      expect(result.items[0].post.id).toBe('p2'); // Featured ranks first
      expect(result.items[0].matchReasons[0].code).toBe(MatchExplanationCode.GENERAL_DISCOVERY);
      expect(result.items[0].matchReasons[0].reason).toContain('Featured opportunity on NxtOpp');
    });

    it('sorts matched candidates deterministically by score descending', () => {
      const highMatch = createPost({
        id: 'high-match',
        type: PostType.INTERNSHIP, // +10
        mode: PostMode.ONLINE, // +4
        tags: ['TypeScript', 'Python'] // +6
      });

      const lowMatch = createPost({
        id: 'low-match',
        type: PostType.CONFERENCE,
        mode: PostMode.IN_PERSON,
        tags: ['Python'] // +3
      });

      const result = rankAndDiversifyCandidates(
        [lowMatch, highMatch],
        fullStudentProfile,
        1,
        10,
        baseReferenceDate
      );

      expect(result.isPersonalized).toBe(true);
      expect(result.items[0].post.id).toBe('high-match');
      expect(result.items[0].matchScore).toBeGreaterThan(result.items[1].matchScore || 0);
    });

    it('enforces organizer diversity to avoid dominating feed with single company', () => {
      // 4 opportunities from Google DeepMind, and 1 from Microsoft
      const candidates = [
        createPost({ id: 'gdm-1', organizer: 'Google DeepMind', type: PostType.INTERNSHIP, tags: ['TypeScript'] }),
        createPost({ id: 'gdm-2', organizer: 'Google DeepMind', type: PostType.INTERNSHIP, tags: ['TypeScript'] }),
        createPost({ id: 'gdm-3', organizer: 'Google DeepMind', type: PostType.INTERNSHIP, tags: ['TypeScript'] }),
        createPost({ id: 'gdm-4', organizer: 'Google DeepMind', type: PostType.INTERNSHIP, tags: ['TypeScript'] }),
        createPost({ id: 'msft-1', organizer: 'Microsoft', type: PostType.INTERNSHIP, tags: ['TypeScript'] })
      ];

      const result = rankAndDiversifyCandidates(
        candidates,
        fullStudentProfile,
        1,
        5,
        baseReferenceDate
      );

      const top3Organizers = result.items.slice(0, 3).map((i) => i.post.organizer);
      // Microsoft must be included within top 3 rather than Google DeepMind taking all 3 top slots
      expect(top3Organizers).toContain('Microsoft');
    });

    it('paginates results accurately with page and limit parameters', () => {
      const candidates = [
        createPost({ id: 'p1', tags: ['TypeScript'] }),
        createPost({ id: 'p2', tags: ['TypeScript'] }),
        createPost({ id: 'p3', tags: ['TypeScript'] }),
        createPost({ id: 'p4', tags: ['TypeScript'] })
      ];

      const page1 = rankAndDiversifyCandidates(candidates, fullStudentProfile, 1, 2, baseReferenceDate);
      const page2 = rankAndDiversifyCandidates(candidates, fullStudentProfile, 2, 2, baseReferenceDate);

      expect(page1.items).toHaveLength(2);
      expect(page2.items).toHaveLength(2);
      expect(page1.total).toBe(4);
      expect(page1.items[0].post.id).not.toBe(page2.items[0].post.id);
    });

    it('deduplicates repeated opportunity ids and adds a neutral eligibility check reason', () => {
      const post = createPost({ id: 'duplicate-id', eligibility: null });
      const result = rankAndDiversifyCandidates([post, post], fullStudentProfile, 1, 10, baseReferenceDate);
      expect(result.total).toBe(1);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].eligibilityState).toBe(EligibilityState.UNKNOWN);
      expect(result.items[0].matchReasons.some((r) => r.code === MatchExplanationCode.ELIGIBILITY_CHECK)).toBe(true);
    });
  });
});
