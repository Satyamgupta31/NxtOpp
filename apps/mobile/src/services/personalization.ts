import { DiscoveryPostDto, ProfileDto } from '@nxtopp/shared';

export interface ScoredOpportunity {
  post: DiscoveryPostDto;
  score: number;
  matchReasons: string[];
}

const TYPE_KEYWORD_MAP: Record<string, string[]> = {
  INTERNSHIP: ['internship', 'intern', 'co-op'],
  HACKATHON: ['hackathon', 'buildathon', 'hack'],
  RESEARCH_GRANT: ['research', 'grant', 'lab'],
  SCHOLARSHIP: ['scholarship', 'bursary', 'financial aid'],
  FELLOWSHIP: ['fellowship', 'residency', 'fellow'],
  WORKSHOP: ['workshop', 'bootcamp', 'training'],
  CONFERENCE: ['conference', 'symposium', 'summit'],
  COMPETITION: ['competition', 'challenge', 'contest']
};

export function scoreOpportunityForStudent(
  post: DiscoveryPostDto,
  profile: ProfileDto | null
): ScoredOpportunity {
  if (!profile) {
    return { post, score: 0, matchReasons: [] };
  }

  let score = 0;
  const matchReasons: string[] = [];
  const postText = `${post.title} ${post.description} ${post.organizer} ${(post.tags || []).join(' ')}`.toLowerCase();

  // 1. Check Opportunity Type / Interest matching
  const interests = Array.isArray(profile.interests) ? profile.interests : [];
  for (const interest of interests) {
    const interestLower = interest.toLowerCase();
    const typeKeywords = TYPE_KEYWORD_MAP[post.type] || [];

    const matchesType = typeKeywords.some((kw) => interestLower.includes(kw));
    const matchesCategory = post.category?.name.toLowerCase().includes(interestLower);
    const matchesText = postText.includes(interestLower);

    if (matchesType || matchesCategory || matchesText) {
      score += 4;
      matchReasons.push(`Matches interest: ${interest}`);
      break;
    }
  }

  // 2. Check Skills matching (up to 3 skills)
  const skills = Array.isArray(profile.skills) ? profile.skills : [];
  let matchedSkillsCount = 0;
  for (const skill of skills) {
    const skillLower = skill.toLowerCase();
    const hasTag = (post.tags || []).some((t) => t.toLowerCase() === skillLower);
    const inTitleOrDesc = postText.includes(skillLower);

    if (hasTag || inTitleOrDesc) {
      score += 2;
      if (matchedSkillsCount < 2) {
        matchReasons.push(`Uses skill: ${skill}`);
      }
      matchedSkillsCount += 1;
    }
  }

  // 3. Check Career / Industry focus matching
  const careerInterests = Array.isArray(profile.careerInterests)
    ? profile.careerInterests.filter((c) => !c.startsWith('Mode:') && !c.startsWith('Goal:'))
    : [];
  for (const career of careerInterests) {
    const careerLower = career.toLowerCase();
    if (postText.includes(careerLower)) {
      score += 3;
      matchReasons.push(`Aligned with career focus: ${career}`);
      break;
    }
  }

  // 4. Department / Major relevance
  if (profile.department && profile.department.trim()) {
    const deptWords = profile.department
      .toLowerCase()
      .split(/[\s&,/]+/)
      .filter((w) => w.length > 3);
    const matchesDept = deptWords.some((w) => postText.includes(w));
    if (matchesDept) {
      score += 2;
      matchReasons.push(`Relevant to your ${profile.department} studies`);
    }
  }

  return { post, score, matchReasons };
}

export function getPersonalizedRecommendations(
  posts: DiscoveryPostDto[],
  profile: ProfileDto | null,
  limit = 6
): ScoredOpportunity[] {
  if (!profile || posts.length === 0) {
    return posts.slice(0, limit).map((post) => ({ post, score: 0, matchReasons: [] }));
  }

  const scored = posts.map((p) => scoreOpportunityForStudent(p, profile));

  // Sort by score descending; if score tied, featured first, then published date
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.post.isFeatured !== a.post.isFeatured) return (b.post.isFeatured ? 1 : 0) - (a.post.isFeatured ? 1 : 0);
    return new Date(b.post.publishedAt || b.post.createdAt).getTime() - new Date(a.post.publishedAt || a.post.createdAt).getTime();
  });

  return scored.slice(0, limit);
}

export function getClosingSoonOpportunities(
  posts: DiscoveryPostDto[],
  referenceDate: Date = new Date(),
  maxDays = 30,
  limit = 6
): DiscoveryPostDto[] {
  const nowMs = referenceDate.getTime();
  const maxMs = nowMs + maxDays * 24 * 60 * 60 * 1000;

  return posts
    .filter((post) => {
      if (!post.deadline) return false;
      const deadlineMs = new Date(post.deadline).getTime();
      return !isNaN(deadlineMs) && deadlineMs > nowMs && deadlineMs <= maxMs;
    })
    .sort((a, b) => {
      const aMs = new Date(a.deadline!).getTime();
      const bMs = new Date(b.deadline!).getTime();
      return aMs - bMs;
    })
    .slice(0, limit);
}

export function formatUrgencyLabel(deadlinestr: string | null | undefined, referenceDate: Date = new Date()): string {
  if (!deadlinestr) return 'Ongoing';
  const deadline = new Date(deadlinestr);
  const now = referenceDate;
  const diffMs = deadline.getTime() - now.getTime();

  if (diffMs <= 0) return 'Closed';
  const diffDays = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

  if (diffDays === 1) return 'Closes tomorrow';
  if (diffDays <= 7) return `Closes in ${diffDays} days`;
  if (diffDays <= 14) return `Closes in ~2 weeks`;
  return `Closes in ${diffDays} days`;
}

export function isOpportunityExpired(deadline: string | null | undefined, referenceDate: Date = new Date()): boolean {
  if (!deadline) return false;
  const deadlineMs = new Date(deadline).getTime();
  if (isNaN(deadlineMs)) return false;
  return deadlineMs <= referenceDate.getTime();
}

export function isValidApplicationUrl(urlString: string | null | undefined): boolean {
  if (!urlString || typeof urlString !== 'string') return false;
  const trimmed = urlString.trim().replace(/[\u200B-\u200D\uFEFF]/g, '');
  if (!trimmed.startsWith('https://') && !trimmed.startsWith('http://')) {
    return false;
  }

  // Keep validation compatible with React Native runtimes where URL may not be
  // available globally, while still requiring a real HTTP(S) hostname.
  const hostnamePattern = /^https?:\/\/([^\s/?#]+)(?:[/?#]|$)/i;
  const hostnameMatch = trimmed.match(hostnamePattern);
  if (!hostnameMatch || !hostnameMatch[1] || !hostnameMatch[1].includes('.')) return false;

  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname.length > 0;
  } catch {
    return true;
  }
}

