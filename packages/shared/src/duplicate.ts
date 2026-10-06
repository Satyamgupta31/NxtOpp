import { DuplicateCandidate, DuplicateCheckResult } from './types';
import { PostStatus } from './enums';

export function normalizeUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    let urlStr = rawUrl.trim();
    if (!urlStr.startsWith('http://') && !urlStr.startsWith('https://')) {
      urlStr = 'https://' + urlStr;
    }
    const parsed = new URL(urlStr);

    let host = parsed.hostname.toLowerCase();
    if (host.startsWith('www.')) {
      host = host.slice(4);
    }

    const trackingParams = new Set([
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'fbclid',
      'gclid',
      'ref',
      'source',
      'sub_id',
      'aff_id'
    ]);

    const cleanParams = new URLSearchParams();
    const sortedKeys = Array.from(parsed.searchParams.keys()).sort();
    for (const key of sortedKeys) {
      if (!trackingParams.has(key.toLowerCase())) {
        const val = parsed.searchParams.get(key);
        if (val !== null) cleanParams.append(key, val);
      }
    }

    let pathname = parsed.pathname.replace(/\/+$/, '');
    if (!pathname) pathname = '';

    const queryString = cleanParams.toString();
    return `${host}${pathname}${queryString ? '?' + queryString : ''}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const d: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost
      );
    }
  }
  return d[m][n];
}

export function stringSimilarity(str1: string, str2: string): number {
  const s1 = (str1 || '').trim().toLowerCase();
  const s2 = (str2 || '').trim().toLowerCase();
  if (!s1 && !s2) return 1;
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;

  const maxLength = Math.max(s1.length, s2.length);
  if (maxLength === 0) return 1.0;

  const distance = levenshteinDistance(s1, s2);
  const levRatio = (maxLength - distance) / maxLength;

  const tokens1 = new Set(s1.split(/[^a-z0-9]+/).filter(Boolean));
  const tokens2 = new Set(s2.split(/[^a-z0-9]+/).filter(Boolean));

  if (tokens1.size === 0 || tokens2.size === 0) return levRatio;

  let intersectionCount = 0;
  for (const t of tokens1) {
    if (tokens2.has(t)) intersectionCount++;
  }
  const unionCount = new Set([...tokens1, ...tokens2]).size;
  const jaccardRatio = unionCount > 0 ? intersectionCount / unionCount : 0;

  return Math.max(levRatio * 0.4 + jaccardRatio * 0.6, jaccardRatio, levRatio);
}

export interface PostCandidateForDuplicate {
  id: string;
  title: string;
  organizer: string;
  sourceUrl: string;
  deadline?: string | Date | null;
  status: PostStatus;
}

export interface NewPostSubmissionParams {
  title: string;
  organizer: string;
  sourceUrl: string;
  deadline?: string | Date | null;
  excludePostId?: string;
}

export function detectDuplicates(
  newPost: NewPostSubmissionParams,
  existingPosts: PostCandidateForDuplicate[]
): DuplicateCheckResult {
  const normalizedNewTargetUrl = normalizeUrl(newPost.sourceUrl);
  const candidates: DuplicateCandidate[] = [];

  for (const post of existingPosts) {
    if (newPost.excludePostId && post.id === newPost.excludePostId) continue;
    if (post.status === PostStatus.REJECTED || post.status === PostStatus.DRAFT) continue;

    const matchReasons: string[] = [];
    let score = 0;

    const normExistingUrl = normalizeUrl(post.sourceUrl);
    if (normalizedNewTargetUrl && normExistingUrl && normalizedNewTargetUrl === normExistingUrl) {
      score += 0.85;
      matchReasons.push('Exact normalized URL match');
    }

    const titleSim = stringSimilarity(newPost.title, post.title);
    if (titleSim >= 0.85) {
      score += 0.5;
      matchReasons.push(`High title similarity (${Math.round(titleSim * 100)}%)`);
    } else if (titleSim >= 0.65) {
      score += 0.25;
      matchReasons.push(`Moderate title similarity (${Math.round(titleSim * 100)}%)`);
    }

    const orgSim = stringSimilarity(newPost.organizer, post.organizer);
    if (orgSim >= 0.85) {
      score += 0.2;
      matchReasons.push(`Matching organizer (${post.organizer})`);
    }

    if (newPost.deadline && post.deadline) {
      const d1 = new Date(newPost.deadline).toISOString().slice(0, 10);
      const d2 = new Date(post.deadline).toISOString().slice(0, 10);
      if (d1 === d2) {
        score += 0.1;
        matchReasons.push(`Matching deadline date (${d1})`);
      }
    }

    const finalScore = Math.min(1.0, score);
    if (finalScore >= 0.50) {
      candidates.push({
        id: post.id,
        title: post.title,
        organizer: post.organizer,
        sourceUrl: post.sourceUrl,
        deadline: post.deadline ? new Date(post.deadline).toISOString() : null,
        status: post.status,
        similarityScore: Math.round(finalScore * 100) / 100,
        matchReasons
      });
    }
  }

  candidates.sort((a, b) => b.similarityScore - a.similarityScore);
  const highestScore = candidates.length > 0 ? candidates[0].similarityScore : 0;
  const hasDuplicateWarning = highestScore >= 0.65;

  return {
    hasDuplicateWarning,
    warningMessage: hasDuplicateWarning
      ? 'A similar discovery may already exist on the platform. Please verify before submitting.'
      : undefined,
    highestScore,
    candidates: candidates.slice(0, 5)
  };
}
