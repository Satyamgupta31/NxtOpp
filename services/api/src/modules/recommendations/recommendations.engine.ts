import {
  DiscoveryPostDto,
  EligibilityState,
  MatchExplanation,
  MatchExplanationCode,
  PostMode,
  PostStatus,
  PostType,
  RecommendedOpportunityDto
} from '@nxtopp/shared';

export interface StudentProfileSummary {
  degree?: string | null;
  department?: string | null;
  academicYear?: string | null;
  location?: string | null;
  institutionId?: string | null;
  institutionName?: string | null;
  skills: string[];
  interests: string[];
  careerInterests: string[];
}

export interface CandidateEvaluationResult {
  post: DiscoveryPostDto;
  score: number;
  matchReasons: MatchExplanation[];
  eligibilityState: EligibilityState;
  isEligible: boolean;
}

const TYPE_KEYWORD_MAP: Record<string, string[]> = {
  INTERNSHIP: ['internship', 'intern', 'co-op'],
  HACKATHON: ['hackathon', 'buildathon', 'hack'],
  RESEARCH_GRANT: ['research', 'grant', 'lab'],
  SCHOLARSHIP: ['scholarship', 'bursary', 'financial aid'],
  FELLOWSHIP: ['fellowship', 'residency', 'fellow'],
  WORKSHOP: ['workshop', 'bootcamp', 'training'],
  CONFERENCE: ['conference', 'symposium', 'summit'],
  COMPETITION: ['competition', 'challenge', 'contest'],
  HIRING_CHALLENGE: ['hiring challenge', 'code challenge', 'assessment']
};

function containsTerm(text: string, term: string): boolean {
  const normalizedTerm = term.trim().toLowerCase();
  if (!normalizedTerm) return false;
  const escaped = normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(text);
}

export function parseProfilePreferences(profile: StudentProfileSummary | null | undefined) {
  if (!profile) {
    return {
      skills: [],
      interests: [],
      careerFocus: [],
      preferredModes: [],
      learningGoals: [],
      department: '',
      degree: '',
      academicYear: '',
      location: '',
      institutionId: ''
    };
  }

  const rawCareer = Array.isArray(profile.careerInterests) ? profile.careerInterests : [];

  const preferredModes = rawCareer
    .filter((c) => c.startsWith('Mode: '))
    .map((c) => c.replace('Mode: ', '').trim().toUpperCase());

  const learningGoals = rawCareer
    .filter((c) => c.startsWith('Goal: '))
    .map((c) => c.replace('Goal: ', '').trim());

  const careerFocus = rawCareer
    .filter((c) => !c.startsWith('Mode: ') && !c.startsWith('Goal: '))
    .map((c) => c.trim())
    .filter(Boolean);

  return {
    skills: Array.isArray(profile.skills) ? profile.skills.map((s) => s.trim()).filter(Boolean) : [],
    interests: Array.isArray(profile.interests) ? profile.interests.map((i) => i.trim()).filter(Boolean) : [],
    careerFocus,
    preferredModes,
    learningGoals,
    department: profile.department?.trim() || '',
    degree: profile.degree?.trim() || '',
    academicYear: profile.academicYear?.trim() || '',
    location: profile.location?.trim() || '',
    institutionId: profile.institutionId?.trim() || ''
  };
}

export function hasMeaningfulPreferences(prefs: ReturnType<typeof parseProfilePreferences>): boolean {
  return (
    prefs.skills.length > 0 ||
    prefs.interests.length > 0 ||
    prefs.careerFocus.length > 0 ||
    prefs.preferredModes.length > 0 ||
    Boolean(prefs.department)
  );
}

/**
 * Stage A: Evaluate whether an opportunity is valid and whether the student is eligible.
 * Unknown qualifications are NEVER treated as proof of ineligibility.
 */
export function evaluateEligibility(
  post: DiscoveryPostDto,
  prefs: ReturnType<typeof parseProfilePreferences>,
  referenceDate: Date = new Date()
): { eligibilityState: EligibilityState; isValid: boolean } {
  // 1. Publication status check
  if (post.status !== PostStatus.APPROVED) {
    return { eligibilityState: EligibilityState.UNKNOWN, isValid: false };
  }

  // 2. Expiry checks
  const refMs = referenceDate.getTime();
  if (post.deadline) {
    const deadlineMs = new Date(post.deadline).getTime();
    if (!isNaN(deadlineMs) && deadlineMs < refMs) {
      return { eligibilityState: EligibilityState.UNKNOWN, isValid: false };
    }
  }

  if (post.expiresAt) {
    const expiresMs = new Date(post.expiresAt).getTime();
    if (!isNaN(expiresMs) && expiresMs < refMs) {
      return { eligibilityState: EligibilityState.UNKNOWN, isValid: false };
    }
  }

  // 3. Eligibility text criteria check
  if (!post.eligibility || !post.eligibility.trim()) {
    return { eligibilityState: EligibilityState.UNKNOWN, isValid: true };
  }

  const crit = post.eligibility.toLowerCase();
  const studentDegree = prefs.degree.toLowerCase();
  const studentYear = prefs.academicYear.toLowerCase();

  // Check explicit degree / education level conflict
  const isUndergrad =
    studentDegree.includes('bachelor') ||
    studentDegree.includes('b.tech') ||
    studentDegree.includes('b.e') ||
    studentDegree.includes('b.sc') ||
    studentDegree.includes('undergrad');

  const requiresPhd =
    crit.includes('phd students only') ||
    crit.includes('doctoral candidates only') ||
    crit.includes('must be enrolled in a phd');

  if (requiresPhd && isUndergrad) {
    return { eligibilityState: EligibilityState.INELIGIBLE, isValid: false };
  }

  const requiresMasters =
    crit.includes('masters students only') ||
    crit.includes("master's degree only") ||
    crit.includes('postgraduate students only');

  if (requiresMasters && isUndergrad && !studentDegree.includes('master')) {
    return { eligibilityState: EligibilityState.INELIGIBLE, isValid: false };
  }

  // Check year conflict
  const requiresFinalYear =
    crit.includes('final year only') ||
    crit.includes('graduating class only') ||
    crit.includes('graduating seniors only');

  if (requiresFinalYear && (studentYear.includes('1st') || studentYear.includes('first'))) {
    return { eligibilityState: EligibilityState.INELIGIBLE, isValid: false };
  }

  // Positive eligibility indicator
  if (
    crit.includes('open to all') ||
    crit.includes('all disciplines') ||
    crit.includes('any major') ||
    (prefs.department && containsTerm(crit, prefs.department)) ||
    (prefs.degree && containsTerm(crit, prefs.degree))
  ) {
    return { eligibilityState: EligibilityState.ELIGIBLE, isValid: true };
  }

  // If criteria exists but cannot be verified with certainty, mark UNKNOWN (per product rules)
  return { eligibilityState: EligibilityState.UNKNOWN, isValid: true };
}

/**
 * Stage B: Calculate match score and evidence-backed explanations.
 */
export function scoreCandidate(
  post: DiscoveryPostDto,
  prefs: ReturnType<typeof parseProfilePreferences>,
  eligibilityState: EligibilityState,
  referenceDate: Date = new Date()
): CandidateEvaluationResult {
  let score = 0;
  const matchReasons: MatchExplanation[] = [];
  const postText = `${post.title} ${post.description} ${post.organizer} ${(post.tags || []).join(' ')}`.toLowerCase();

  // 1. Interest & Category Matching (Weight: 10 points)
  for (const interest of prefs.interests) {
    const interestLower = interest.toLowerCase();
    const typeKeywords = TYPE_KEYWORD_MAP[post.type] || [];
    const matchesType = typeKeywords.some((kw) => interestLower.includes(kw));
    const matchesCategory = post.category?.name.toLowerCase().includes(interestLower);
    const matchesText = containsTerm(postText, interestLower);

    if (matchesType || matchesCategory || matchesText) {
      score += 10;
      matchReasons.push({
        code: MatchExplanationCode.INTEREST_MATCH,
        reason: `Matches your interest in ${interest}`
      });
      break;
    }
  }

  // 2. Skill Matching (Weight: up to 9 points, 3 points per skill, max 3)
  const matchedSkills: string[] = [];
  for (const skill of prefs.skills) {
    const skillLower = skill.toLowerCase();
    const hasTag = (post.tags || []).some((t) => t.toLowerCase() === skillLower);
    const inTitleOrDesc = containsTerm(postText, skillLower);

    if (hasTag || inTitleOrDesc) {
      matchedSkills.push(skill);
      score += 3;
      if (matchedSkills.length >= 3) break;
    }
  }
  if (matchedSkills.length > 0) {
    matchReasons.push({
      code: MatchExplanationCode.SKILL_MATCH,
      reason: `Matches your skills in ${matchedSkills.join(', ')}`
    });
  }

  // 3. Career Focus & Goals (Weight: 6 points for career focus, 4 for learning goals)
  let matchedFocus = '';
  for (const career of prefs.careerFocus) {
    const careerLower = career.toLowerCase();
    if (containsTerm(postText, careerLower)) {
      matchedFocus = career;
      score += 6;
      matchReasons.push({
        code: MatchExplanationCode.CAREER_ALIGNMENT,
        reason: `Aligned with your career focus in ${career}`
      });
      break;
    }
  }

  // Learning goals alignment
  for (const goal of prefs.learningGoals) {
    const goalLower = goal.toLowerCase();
    if (goalLower.includes('research') && (post.type === PostType.RESEARCH_GRANT || post.type === PostType.FELLOWSHIP)) {
      score += 4;
      if (!matchedFocus) {
        matchReasons.push({
          code: MatchExplanationCode.CAREER_ALIGNMENT,
          reason: 'Aligned with your academic research goals'
        });
      }
      break;
    }
  }

  // 4. Academic Department & Degree Relevance (Weight: 3 points for dept, 2 for degree)
  if (prefs.department) {
    const deptWords = prefs.department
      .toLowerCase()
      .split(/[\s&,/]+/)
      .filter((w) => w.length > 3);
    const matchesDept = deptWords.some((w) => containsTerm(postText, w));
    if (matchesDept) {
      score += 3;
      matchReasons.push({
        code: MatchExplanationCode.ACADEMIC_RELEVANCE,
        reason: `Relevant to your ${prefs.department} studies`
      });
    }
  }
  if (prefs.degree && containsTerm(postText, prefs.degree.toLowerCase())) {
    score += 2;
  }

  // 5. Preferred Work Mode (Weight: 4 points)
  if (prefs.preferredModes.length > 0) {
    const postMode = String(post.mode).toUpperCase();
    if (prefs.preferredModes.includes(postMode)) {
      score += 4;
      const formattedMode = postMode === 'ONLINE' ? 'remote' : postMode.toLowerCase().replace('_', ' ');
      matchReasons.push({
        code: MatchExplanationCode.WORK_MODE_MATCH,
        reason: `Offered in your preferred ${formattedMode} format`
      });
    }
  }

  // 6. Geographic / Location Match (Weight: 3 points)
  if (prefs.location && post.location) {
    const studentLoc = prefs.location.toLowerCase();
    const postLoc = post.location.toLowerCase();
    const city = studentLoc.split(',')[0].trim();
    if (postLoc.includes(studentLoc) || (city.length > 2 && postLoc.includes(city))) {
      score += 3;
      matchReasons.push({
        code: MatchExplanationCode.LOCATION_MATCH,
        reason: `Located in ${post.location}`
      });
    }
  }

  // 7. Secondary Signals: Featured & Deadline Urgency (1–2 points)
  if (post.isFeatured) {
    score += 2;
  }

  if (post.deadline) {
    const deadlineMs = new Date(post.deadline).getTime();
    const diffDays = Math.ceil((deadlineMs - referenceDate.getTime()) / (24 * 60 * 60 * 1000));
    if (diffDays > 0 && diffDays <= 7) {
      score += 2;
      matchReasons.push({
        code: MatchExplanationCode.DEADLINE_URGENT,
        reason: diffDays === 1 ? 'Application closes tomorrow' : `Application closes in ${diffDays} days`
      });
    } else if (diffDays > 7 && diffDays <= 14) {
      score += 1;
    }
  }

  return {
    post,
    score,
    matchReasons,
    eligibilityState,
    isEligible: eligibilityState === EligibilityState.ELIGIBLE
  };
}

/**
 * Stage C: Deterministic ranking, diversity enforcement, and pagination.
 */
export function rankAndDiversifyCandidates(
  candidates: DiscoveryPostDto[],
  profile: StudentProfileSummary | null | undefined,
  page = 1,
  limit = 10,
  referenceDate: Date = new Date()
): { items: RecommendedOpportunityDto[]; total: number; isPersonalized: boolean } {
  const prefs = parseProfilePreferences(profile);
  const isPersonalizedActive = hasMeaningfulPreferences(prefs);
  const uniqueCandidates = Array.from(new Map(candidates.map((candidate) => [candidate.id, candidate])).values());

  // 1. Evaluate Stage A and Stage B
  const evaluated: CandidateEvaluationResult[] = [];
  for (const post of uniqueCandidates) {
    const { eligibilityState, isValid } = evaluateEligibility(post, prefs, referenceDate);
    if (!isValid) continue;

    const result = scoreCandidate(post, prefs, eligibilityState, referenceDate);
    if (eligibilityState === EligibilityState.UNKNOWN) {
      result.matchReasons.push({
        code: MatchExplanationCode.ELIGIBILITY_CHECK,
        reason: 'Check the official opportunity details for eligibility requirements'
      });
    }
    evaluated.push(result);
  }

  // Determine if we have matched items
  const matched = evaluated.filter((e) => e.score > 0);
  const usePersonalization = isPersonalizedActive && matched.length > 0;

  let rankedCandidates: CandidateEvaluationResult[] = [];

  if (usePersonalization) {
    // Deterministic tie breaking:
    // 1. Score desc
    // 2. isFeatured desc
    // 3. deadline asc (urgent first)
    // 4. publishedAt desc
    // 5. id asc
    matched.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.post.isFeatured !== a.post.isFeatured) return (b.post.isFeatured ? 1 : 0) - (a.post.isFeatured ? 1 : 0);
      if (a.post.deadline && b.post.deadline) {
        const dDiff = new Date(a.post.deadline).getTime() - new Date(b.post.deadline).getTime();
        if (dDiff !== 0) return dDiff;
      }
      const aPub = new Date(a.post.publishedAt || a.post.createdAt).getTime();
      const bPub = new Date(b.post.publishedAt || b.post.createdAt).getTime();
      if (bPub !== aPub) return bPub - aPub;
      return a.post.id.localeCompare(b.post.id);
    });

    // Diversity enforcement:
    // Avoid showing excessive opportunities from the same organizer (max 2)
    // or same category/type (max 3) in the top batch when alternatives exist
    const organizerCount = new Map<string, number>();
    const typeCount = new Map<string, number>();
    const diverseList: CandidateEvaluationResult[] = [];
    const overflowList: CandidateEvaluationResult[] = [];

    for (const item of matched) {
      const orgKey = item.post.organizer.toLowerCase().trim();
      const currentOrgCount = organizerCount.get(orgKey) || 0;
      const typeKey = item.post.type;
      const currentTypeCount = typeCount.get(typeKey) || 0;

      if (currentOrgCount < 2 && currentTypeCount < 3) {
        organizerCount.set(orgKey, currentOrgCount + 1);
        typeCount.set(typeKey, currentTypeCount + 1);
        diverseList.push(item);
      } else {
        overflowList.push(item);
      }
    }

    rankedCandidates = [...diverseList, ...overflowList];
  } else {
    // Honest Fallback to General Discovery
    // Sort by featured, freshness, and deadline
    rankedCandidates = [...evaluated];
    rankedCandidates.sort((a, b) => {
      if (b.post.isFeatured !== a.post.isFeatured) return (b.post.isFeatured ? 1 : 0) - (a.post.isFeatured ? 1 : 0);
      const aPub = new Date(a.post.publishedAt || a.post.createdAt).getTime();
      const bPub = new Date(b.post.publishedAt || b.post.createdAt).getTime();
      if (bPub !== aPub) return bPub - aPub;
      return a.post.id.localeCompare(b.post.id);
    });
  }

  const total = rankedCandidates.length;
  const skip = (page - 1) * limit;
  const pageItems = rankedCandidates.slice(skip, skip + limit);

  const items: RecommendedOpportunityDto[] = pageItems.map((item) => {
    if (!usePersonalization) {
      return {
        post: item.post,
        matchScore: 0,
        matchReasons: [
          {
            code: MatchExplanationCode.GENERAL_DISCOVERY,
            reason: item.post.isFeatured ? 'Featured opportunity on NxtOpp' : 'Trending discovery on NxtOpp'
          }
        ],
        eligibilityState: item.eligibilityState,
        isPersonalized: false
      };
    }

    return {
      post: item.post,
      matchScore: item.score,
      matchReasons: item.matchReasons,
      eligibilityState: item.eligibilityState,
      isPersonalized: true
    };
  });

  return {
    items,
    total,
    isPersonalized: usePersonalization
  };
}

