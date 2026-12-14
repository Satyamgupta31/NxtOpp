import {
  DiscoveryPostDto,
  PostMode,
  PostStatus,
  PostType
} from '@nxtopp/shared';
import { isValidApplicationUrl } from './personalization';

export interface DateValidationResult {
  isValid: boolean;
  error?: string;
  isoString?: string;
}

export interface ContributeFormFields {
  title: string;
  organizer: string;
  type: string;
  sourceUrl: string;
  location?: string;
  mode: string;
  deadline?: string;
  eligibility?: string;
  description: string;
  tags?: string;
}

export interface ResubmitFormFields {
  title: string;
  organizer?: string;
  sourceUrl: string;
  location?: string;
  deadline?: string;
  eligibility?: string;
  description: string;
}

export interface ValidationResult<T> {
  isValid: boolean;
  errors: Record<string, string>;
  payload?: T;
}

export interface ReviewFeedback {
  comments: string;
  reviewerName?: string;
  action?: string;
  date?: string;
}

/**
 * Validates a deadline date string against calendar rules, preventing any JavaScript RangeError.
 * Ensures the date is in the future.
 */
export function validateDeadlineDate(
  dateStr: string | null | undefined,
  referenceDate: Date = new Date()
): DateValidationResult {
  if (!dateStr || !dateStr.trim()) {
    return { isValid: true, isoString: undefined };
  }

  const trimmed = dateStr.trim();
  // Support YYYY-MM-DD or ISO 8601 strings
  const dateRegex = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/;
  const match = trimmed.match(dateRegex);
  if (!match) {
    return {
      isValid: false,
      error: 'Please enter deadline in YYYY-MM-DD format (e.g. 2026-12-31).'
    };
  }

  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return { isValid: false, error: 'Please enter a valid calendar date.' };
  }

  // Create UTC date at end of day and ensure no calendar rollover occurred (e.g., Feb 31)
  const parsed = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  if (
    isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return { isValid: false, error: 'Please enter a valid calendar date.' };
  }

  // Application deadline must be in the future
  if (parsed.getTime() < referenceDate.getTime()) {
    return { isValid: false, error: 'Application deadline must be a future date.' };
  }

  return { isValid: true, isoString: parsed.toISOString() };
}

/**
 * Validates the student Contribute submission form against shared schema rules.
 */
export function validateContributeForm(
  fields: ContributeFormFields,
  referenceDate: Date = new Date()
): ValidationResult<any> {
  const errors: Record<string, string> = {};

  // Title: min 5, max 200
  const title = fields.title?.trim() || '';
  if (!title) {
    errors.title = 'Opportunity title is required (min 5 characters).';
  } else if (title.length < 5) {
    errors.title = 'Title must be at least 5 characters.';
  } else if (title.length > 200) {
    errors.title = 'Title cannot exceed 200 characters.';
  }

  // Organizer: min 2, max 150
  const organizer = fields.organizer?.trim() || '';
  if (!organizer) {
    errors.organizer = 'Organizing entity or company name is required.';
  } else if (organizer.length < 2) {
    errors.organizer = 'Organizer name must be at least 2 characters.';
  } else if (organizer.length > 150) {
    errors.organizer = 'Organizer name cannot exceed 150 characters.';
  }

  // Source URL: required valid HTTP/HTTPS URL
  const sourceUrl = fields.sourceUrl?.trim() || '';
  if (!sourceUrl) {
    errors.sourceUrl = 'Official primary source URL is required.';
  } else if (!isValidApplicationUrl(sourceUrl)) {
    errors.sourceUrl = 'Must be a valid web URL (https://... or http://...).';
  }

  // Mode & Location: if mode is IN_PERSON or HYBRID, location is required
  const mode = fields.mode || PostMode.ONLINE;
  const location = fields.location?.trim() || '';
  if (mode === PostMode.IN_PERSON || mode === PostMode.HYBRID) {
    if (!location) {
      errors.location = 'Location is required for in-person or hybrid opportunities.';
    } else if (location.length > 150) {
      errors.location = 'Location cannot exceed 150 characters.';
    }
  }

  // Deadline: optional, but if provided must be a valid future date
  let deadlineIso: string | undefined = undefined;
  if (fields.deadline && fields.deadline.trim()) {
    const deadlineResult = validateDeadlineDate(fields.deadline, referenceDate);
    if (!deadlineResult.isValid) {
      errors.deadline = deadlineResult.error || 'Invalid deadline date.';
    } else {
      deadlineIso = deadlineResult.isoString;
    }
  }

  // Description: min 20, max 5000
  const description = fields.description?.trim() || '';
  if (!description) {
    errors.description = 'Description is required (min 20 characters).';
  } else if (description.length < 20) {
    errors.description = 'Description must be at least 20 characters.';
  } else if (description.length > 5000) {
    errors.description = 'Description cannot exceed 5000 characters.';
  }

  // Eligibility: max 1000
  const eligibility = fields.eligibility?.trim() || '';
  if (eligibility && eligibility.length > 1000) {
    errors.eligibility = 'Eligibility criteria cannot exceed 1000 characters.';
  }

  const isValid = Object.keys(errors).length === 0;

  const payload = isValid
    ? {
        title,
        organizer,
        type: fields.type || PostType.HACKATHON,
        sourceUrl,
        location: mode !== PostMode.ONLINE && location ? location : undefined,
        mode,
        deadline: deadlineIso,
        eligibility: eligibility || undefined,
        description,
        tags: fields.tags
          ? fields.tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean)
          : []
      }
    : undefined;

  return { isValid, errors, payload };
}

/**
 * Validates the resubmission form for CHANGES_REQUESTED posts.
 */
export function validateResubmitForm(
  fields: ResubmitFormFields,
  postMode: string = PostMode.ONLINE,
  referenceDate: Date = new Date()
): ValidationResult<any> {
  const errors: Record<string, string> = {};

  const title = fields.title?.trim() || '';
  if (!title) {
    errors.title = 'Title is required (min 5 characters).';
  } else if (title.length < 5) {
    errors.title = 'Title must be at least 5 characters.';
  } else if (title.length > 200) {
    errors.title = 'Title cannot exceed 200 characters.';
  }

  const sourceUrl = fields.sourceUrl?.trim() || '';
  if (!sourceUrl) {
    errors.sourceUrl = 'Source URL is required.';
  } else if (!isValidApplicationUrl(sourceUrl)) {
    errors.sourceUrl = 'Must be a valid web URL (https://... or http://...).';
  }

  const description = fields.description?.trim() || '';
  if (!description) {
    errors.description = 'Description is required (min 20 characters).';
  } else if (description.length < 20) {
    errors.description = 'Description must be at least 20 characters.';
  } else if (description.length > 5000) {
    errors.description = 'Description cannot exceed 5000 characters.';
  }

  let deadlineIso: string | null | undefined = undefined;
  if (fields.deadline && fields.deadline.trim()) {
    const deadlineResult = validateDeadlineDate(fields.deadline, referenceDate);
    if (!deadlineResult.isValid) {
      errors.deadline = deadlineResult.error || 'Invalid deadline date.';
    } else {
      deadlineIso = deadlineResult.isoString;
    }
  } else {
    deadlineIso = null;
  }

  const location = fields.location?.trim() || '';
  if ((postMode === PostMode.IN_PERSON || postMode === PostMode.HYBRID) && !location) {
    errors.location = 'Location is required for in-person or hybrid opportunities.';
  }

  const eligibility = fields.eligibility?.trim() || '';
  if (eligibility && eligibility.length > 1000) {
    errors.eligibility = 'Eligibility cannot exceed 1000 characters.';
  }

  const isValid = Object.keys(errors).length === 0;

  const payload = isValid
    ? {
        title,
        sourceUrl,
        description,
        deadline: deadlineIso,
        eligibility: eligibility || null,
        ...(fields.organizer?.trim() ? { organizer: fields.organizer.trim() } : {}),
        ...(postMode !== PostMode.ONLINE && location ? { location } : {})
      }
    : undefined;

  return { isValid, errors, payload };
}

/**
 * Extracts latest reviewer comments and feedback for a contribution.
 */
export function getLatestReviewFeedback(post: DiscoveryPostDto): ReviewFeedback | null {
  if (post.reviews && post.reviews.length > 0) {
    // Look for REQUEST_CHANGES or REJECT review first
    const relevantReview =
      post.reviews.find(
        (r) =>
          (r.action === 'REQUEST_CHANGES' || r.action === 'REJECT') &&
          Boolean(r.comments && r.comments.trim())
      ) ||
      post.reviews.find((r) => Boolean(r.comments && r.comments.trim())) ||
      post.reviews[0];

    if (relevantReview && relevantReview.comments && relevantReview.comments.trim()) {
      return {
        comments: relevantReview.comments.trim(),
        reviewerName: relevantReview.reviewer?.name,
        action: relevantReview.action,
        date: relevantReview.createdAt
      };
    }
  }

  if (post.verification && post.verification.notes && post.verification.notes.trim()) {
    return {
      comments: post.verification.notes.trim(),
      reviewerName: post.verification.ambassador?.name,
      action: post.verification.status,
      date: post.verification.verifiedAt
    };
  }

  return null;
}

/**
 * Returns badge configuration colors and styling for post status.
 */
export function getStatusBadgeConfig(status: PostStatus | string): {
  bg: string;
  text: string;
  borderColor: string;
  label: string;
} {
  switch (status) {
    case 'APPROVED':
      return {
        bg: '#ECFDF5',
        text: '#047857',
        borderColor: '#A7F3D0',
        label: 'APPROVED'
      };
    case 'PENDING_REVIEW':
      return {
        bg: '#FEF3C7',
        text: '#92400E',
        borderColor: '#FDE68A',
        label: 'PENDING REVIEW'
      };
    case 'CHANGES_REQUESTED':
      return {
        bg: '#EFF6FF',
        text: '#1D4ED8',
        borderColor: '#BFDBFE',
        label: 'CHANGES REQUESTED'
      };
    case 'REJECTED':
      return {
        bg: '#FFF1F2',
        text: '#BE123C',
        borderColor: '#FECDD3',
        label: 'REJECTED'
      };
    default:
      return {
        bg: '#F1F5F9',
        text: '#475569',
        borderColor: '#E2E8F0',
        label: String(status).replace('_', ' ')
      };
  }
}

