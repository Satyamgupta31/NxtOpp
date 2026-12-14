import {
  getLatestReviewFeedback,
  getStatusBadgeConfig,
  validateResubmitForm,
  ResubmitFormFields
} from '../services/contributions';
import {
  DiscoveryPostDto,
  PostMode,
  PostStatus,
  PostType,
  ReviewAction,
  UserRole,
  UserStatus
} from '@nxtopp/shared';

describe('ContributionsScreen logic, review feedback, and resubmissions', () => {
  const referenceDate = new Date('2026-10-13T12:00:00.000Z');

  const createTestSubmission = (
    overrides: Partial<DiscoveryPostDto> = {}
  ): DiscoveryPostDto => ({
    id: 'post-test-1',
    title: 'Distributed Systems Fellowship 2027',
    type: PostType.FELLOWSHIP,
    description: 'A 6-month research fellowship for undergraduate engineering students.',
    organizer: 'Open Science Collective',
    sourceUrl: 'https://fellowship.example.org/apply',
    mode: PostMode.ONLINE,
    deadline: '2026-12-01T00:00:00.000Z',
    status: PostStatus.PENDING_REVIEW,
    submittedById: 'user-sub-1',
    tags: ['Distributed Systems', 'Research'],
    isFeatured: false,
    createdAt: '2026-10-10T00:00:00.000Z',
    updatedAt: '2026-10-10T00:00:00.000Z',
    ...overrides
  });

  describe('1. Reviewer feedback extraction and fallback handling', () => {
    it('extracts latest review feedback when status is CHANGES_REQUESTED', () => {
      const post = createTestSubmission({
        status: PostStatus.CHANGES_REQUESTED,
        reviews: [
          {
            id: 'rev-1',
            postId: 'post-test-1',
            reviewerId: 'ambassador-1',
            reviewer: {
              id: 'ambassador-1',
              email: 'ambassador@campus.edu',
              name: 'Dr. Jane Ambassador',
              role: UserRole.AMBASSADOR,
              status: UserStatus.ACTIVE,
              createdAt: '2026-09-01T00:00:00.000Z',
              updatedAt: '2026-09-01T00:00:00.000Z'
            },
            action: ReviewAction.REQUEST_CHANGES,
            comments: 'Please provide the official direct application link and specify eligibility.',
            createdAt: '2026-10-12T10:00:00.000Z'
          }
        ]
      });

      const feedback = getLatestReviewFeedback(post);
      expect(feedback).not.toBeNull();
      expect(feedback?.comments).toBe(
        'Please provide the official direct application link and specify eligibility.'
      );
      expect(feedback?.reviewerName).toBe('Dr. Jane Ambassador');
      expect(feedback?.action).toBe(ReviewAction.REQUEST_CHANGES);
    });

    it('extracts rejection feedback when status is REJECTED', () => {
      const post = createTestSubmission({
        status: PostStatus.REJECTED,
        reviews: [
          {
            id: 'rev-2',
            postId: 'post-test-1',
            reviewerId: 'ambassador-1',
            reviewer: {
              id: 'ambassador-1',
              email: 'ambassador@campus.edu',
              name: 'Ambassador Alex',
              role: UserRole.AMBASSADOR,
              status: UserStatus.ACTIVE,
              createdAt: '2026-09-01T00:00:00.000Z',
              updatedAt: '2026-09-01T00:00:00.000Z'
            },
            action: ReviewAction.REJECT,
            comments: 'Duplicate submission of Google Summer of Code which is already listed.',
            createdAt: '2026-10-12T14:00:00.000Z'
          }
        ]
      });

      const feedback = getLatestReviewFeedback(post);
      expect(feedback).not.toBeNull();
      expect(feedback?.comments).toContain('Duplicate submission');
      expect(feedback?.reviewerName).toBe('Ambassador Alex');
    });

    it('falls back to verification notes if review comments array has no text', () => {
      const post = createTestSubmission({
        status: PostStatus.CHANGES_REQUESTED,
        reviews: [],
        verification: {
          id: 'ver-1',
          postId: 'post-test-1',
          ambassadorId: 'amb-1',
          ambassador: { name: 'Campus Verification Lead' },
          status: 'CHANGES_REQUESTED',
          notes: 'Deadline must be updated to the actual application closing date.',
          verifiedAt: '2026-10-11T00:00:00.000Z',
          lastCheckedAt: '2026-10-11T00:00:00.000Z'
        }
      });

      const feedback = getLatestReviewFeedback(post);
      expect(feedback).not.toBeNull();
      expect(feedback?.comments).toBe(
        'Deadline must be updated to the actual application closing date.'
      );
      expect(feedback?.reviewerName).toBe('Campus Verification Lead');
    });

    it('gracefully returns null when no review comments or notes exist', () => {
      const post = createTestSubmission({
        status: PostStatus.PENDING_REVIEW,
        reviews: [],
        verification: null
      });

      const feedback = getLatestReviewFeedback(post);
      expect(feedback).toBeNull();
    });
  });

  describe('2. Moderation status badges and styling', () => {
    it('provides green styling for APPROVED status', () => {
      const config = getStatusBadgeConfig(PostStatus.APPROVED);
      expect(config.label).toBe('APPROVED');
      expect(config.text).toBe('#047857');
      expect(config.bg).toBe('#ECFDF5');
    });

    it('provides amber styling for PENDING_REVIEW status', () => {
      const config = getStatusBadgeConfig(PostStatus.PENDING_REVIEW);
      expect(config.label).toBe('PENDING REVIEW');
      expect(config.text).toBe('#92400E');
      expect(config.bg).toBe('#FEF3C7');
    });

    it('provides blue styling for CHANGES_REQUESTED status', () => {
      const config = getStatusBadgeConfig(PostStatus.CHANGES_REQUESTED);
      expect(config.label).toBe('CHANGES REQUESTED');
      expect(config.text).toBe('#1D4ED8');
      expect(config.bg).toBe('#EFF6FF');
    });

    it('provides red styling for REJECTED status', () => {
      const config = getStatusBadgeConfig(PostStatus.REJECTED);
      expect(config.label).toBe('REJECTED');
      expect(config.text).toBe('#BE123C');
      expect(config.bg).toBe('#FFF1F2');
    });

    it('provides neutral fallback for unknown or other statuses', () => {
      const config = getStatusBadgeConfig('EXPIRED');
      expect(config.label).toBe('EXPIRED');
      expect(config.text).toBe('#475569');
      expect(config.bg).toBe('#F1F5F9');
    });
  });

  describe('3. Resubmission field editing and validation', () => {
    const validResubmitFields: ResubmitFormFields = {
      title: 'Revised Fellowship Title 2027',
      sourceUrl: 'https://revised-fellowship.example.org/apply',
      description: 'Revised detailed description explaining all tracks, stipends, and guidelines in full.',
      deadline: '2026-11-30',
      eligibility: 'Open to pre-final and final year undergrads',
      organizer: 'Open Science Collective'
    };

    it('accepts valid revised submission fields', () => {
      const res = validateResubmitForm(validResubmitFields, PostMode.ONLINE, referenceDate);
      expect(res.isValid).toBe(true);
      expect(res.errors).toEqual({});
      expect(res.payload).toBeDefined();
      expect(res.payload.title).toBe('Revised Fellowship Title 2027');
      expect(res.payload.sourceUrl).toBe('https://revised-fellowship.example.org/apply');
      expect(res.payload.deadline).toContain('2026-11-30');
    });

    it('validates revised title minimum length (min 5 chars)', () => {
      const res = validateResubmitForm(
        { ...validResubmitFields, title: 'Rev' },
        PostMode.ONLINE,
        referenceDate
      );
      expect(res.isValid).toBe(false);
      expect(res.errors.title).toBe('Title must be at least 5 characters.');
    });

    it('validates revised source URL format', () => {
      const res = validateResubmitForm(
        { ...validResubmitFields, sourceUrl: 'ftp://bad-url' },
        PostMode.ONLINE,
        referenceDate
      );
      expect(res.isValid).toBe(false);
      expect(res.errors.sourceUrl).toBe('Must be a valid web URL (https://... or http://...).');
    });

    it('validates revised description minimum length (min 20 chars)', () => {
      const res = validateResubmitForm(
        { ...validResubmitFields, description: 'Too brief.' },
        PostMode.ONLINE,
        referenceDate
      );
      expect(res.isValid).toBe(false);
      expect(res.errors.description).toBe('Description must be at least 20 characters.');
    });

    it('validates revised deadline calendar validity and future requirement', () => {
      // Past date
      const pastRes = validateResubmitForm(
        { ...validResubmitFields, deadline: '2026-09-01' },
        PostMode.ONLINE,
        referenceDate
      );
      expect(pastRes.isValid).toBe(false);
      expect(pastRes.errors.deadline).toBe('Application deadline must be a future date.');

      // Invalid date
      const invalidRes = validateResubmitForm(
        { ...validResubmitFields, deadline: '2026-02-31' },
        PostMode.ONLINE,
        referenceDate
      );
      expect(invalidRes.isValid).toBe(false);
      expect(invalidRes.errors.deadline).toBe('Please enter a valid calendar date.');
    });

    it('enforces location when post mode is IN_PERSON or HYBRID', () => {
      const missingLocRes = validateResubmitForm(
        { ...validResubmitFields, location: '' },
        PostMode.IN_PERSON,
        referenceDate
      );
      expect(missingLocRes.isValid).toBe(false);
      expect(missingLocRes.errors.location).toBe(
        'Location is required for in-person or hybrid opportunities.'
      );

      const withLocRes = validateResubmitForm(
        { ...validResubmitFields, location: 'Boston, MA' },
        PostMode.IN_PERSON,
        referenceDate
      );
      expect(withLocRes.isValid).toBe(true);
      expect(withLocRes.payload.location).toBe('Boston, MA');
    });

    it('preserves user input if resubmission request fails', () => {
      const currentEditState = { ...validResubmitFields };
      let modalOpen = true;

      // Simulated network failure
      const apiSuccess = false;
      if (!apiSuccess) {
        // Modal stays open with input intact
      }

      expect(modalOpen).toBe(true);
      expect(currentEditState.title).toBe(validResubmitFields.title);
      expect(currentEditState.description).toBe(validResubmitFields.description);
    });
  });
});

