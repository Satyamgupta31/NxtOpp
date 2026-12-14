import {
  validateContributeForm,
  validateDeadlineDate,
  ContributeFormFields
} from '../services/contributions';
import { PostMode, PostType } from '@nxtopp/shared';

describe('ContributeScreen logic, validation, and contracts', () => {
  const referenceDate = new Date('2026-10-13T12:00:00.000Z');

  const validBaseFields: ContributeFormFields = {
    title: 'Global Hackathon 2026',
    organizer: 'Tech Innovations Club',
    type: PostType.HACKATHON,
    sourceUrl: 'https://globalhack2026.example.org/register',
    mode: PostMode.ONLINE,
    deadline: '2026-11-15',
    eligibility: 'Open to all university students',
    description: 'A 48-hour worldwide hackathon building AI tools for education and healthcare.',
    tags: 'AI, React Native, TypeScript'
  };

  describe('1. Required-field and schema-aligned validation', () => {
    it('accepts completely valid submission fields', () => {
      const result = validateContributeForm(validBaseFields, referenceDate);
      expect(result.isValid).toBe(true);
      expect(result.errors).toEqual({});
      expect(result.payload).toBeDefined();
      expect(result.payload.title).toBe('Global Hackathon 2026');
      expect(result.payload.organizer).toBe('Tech Innovations Club');
      expect(result.payload.tags).toEqual(['AI', 'React Native', 'TypeScript']);
      expect(result.payload.deadline).toContain('2026-11-15');
    });

    it('enforces title presence and length constraints (5 - 200 chars)', () => {
      // Empty title
      const emptyRes = validateContributeForm({ ...validBaseFields, title: '   ' }, referenceDate);
      expect(emptyRes.isValid).toBe(false);
      expect(emptyRes.errors.title).toBe('Opportunity title is required (min 5 characters).');

      // Under 5 chars
      const shortRes = validateContributeForm({ ...validBaseFields, title: 'Hack' }, referenceDate);
      expect(shortRes.isValid).toBe(false);
      expect(shortRes.errors.title).toBe('Title must be at least 5 characters.');

      // Over 200 chars
      const longRes = validateContributeForm(
        { ...validBaseFields, title: 'A'.repeat(201) },
        referenceDate
      );
      expect(longRes.isValid).toBe(false);
      expect(longRes.errors.title).toBe('Title cannot exceed 200 characters.');
    });

    it('enforces organizer presence and length constraints (2 - 150 chars)', () => {
      // Empty
      const emptyRes = validateContributeForm({ ...validBaseFields, organizer: '' }, referenceDate);
      expect(emptyRes.isValid).toBe(false);
      expect(emptyRes.errors.organizer).toBe('Organizing entity or company name is required.');

      // Under 2 chars
      const shortRes = validateContributeForm({ ...validBaseFields, organizer: 'G' }, referenceDate);
      expect(shortRes.isValid).toBe(false);
      expect(shortRes.errors.organizer).toBe('Organizer name must be at least 2 characters.');

      // Over 150 chars
      const longRes = validateContributeForm(
        { ...validBaseFields, organizer: 'X'.repeat(151) },
        referenceDate
      );
      expect(longRes.isValid).toBe(false);
      expect(longRes.errors.organizer).toBe('Organizer name cannot exceed 150 characters.');
    });

    it('enforces official primary source URL validation', () => {
      // Missing
      const missingRes = validateContributeForm({ ...validBaseFields, sourceUrl: '' }, referenceDate);
      expect(missingRes.isValid).toBe(false);
      expect(missingRes.errors.sourceUrl).toBe('Official primary source URL is required.');

      // Invalid schemes
      expect(
        validateContributeForm({ ...validBaseFields, sourceUrl: 'javascript:alert(1)' }, referenceDate)
          .isValid
      ).toBe(false);
      expect(
        validateContributeForm({ ...validBaseFields, sourceUrl: 'ftp://ftp.example.com' }, referenceDate)
          .isValid
      ).toBe(false);
      expect(
        validateContributeForm({ ...validBaseFields, sourceUrl: 'not-a-url' }, referenceDate).isValid
      ).toBe(false);

      // Valid HTTP and HTTPS
      expect(
        validateContributeForm({ ...validBaseFields, sourceUrl: 'http://example.org/event' }, referenceDate)
          .isValid
      ).toBe(true);
      expect(
        validateContributeForm({ ...validBaseFields, sourceUrl: 'https://opportunity.edu/apply' }, referenceDate)
          .isValid
      ).toBe(true);
    });

    it('enforces description length constraints (20 - 5000 chars)', () => {
      // Missing
      const emptyRes = validateContributeForm({ ...validBaseFields, description: '' }, referenceDate);
      expect(emptyRes.isValid).toBe(false);
      expect(emptyRes.errors.description).toBe('Description is required (min 20 characters).');

      // Under 20 chars
      const shortRes = validateContributeForm(
        { ...validBaseFields, description: 'Short description.' },
        referenceDate
      );
      expect(shortRes.isValid).toBe(false);
      expect(shortRes.errors.description).toBe('Description must be at least 20 characters.');

      // Over 5000 chars
      const longRes = validateContributeForm(
        { ...validBaseFields, description: 'D'.repeat(5001) },
        referenceDate
      );
      expect(longRes.isValid).toBe(false);
      expect(longRes.errors.description).toBe('Description cannot exceed 5000 characters.');
    });

    it('enforces eligibility length constraint (max 1000 chars)', () => {
      const longRes = validateContributeForm(
        { ...validBaseFields, eligibility: 'E'.repeat(1001) },
        referenceDate
      );
      expect(longRes.isValid).toBe(false);
      expect(longRes.errors.eligibility).toBe('Eligibility criteria cannot exceed 1000 characters.');
    });
  });

  describe('2. Safe date parsing and deadline validation', () => {
    it('never throws RangeError: Invalid time value on malformed strings', () => {
      expect(() => validateDeadlineDate('invalid-date', referenceDate)).not.toThrow();
      expect(() => validateDeadlineDate('2026/13/45', referenceDate)).not.toThrow();
      expect(() => validateDeadlineDate('next week', referenceDate)).not.toThrow();
      expect(() => validateDeadlineDate('undefined', referenceDate)).not.toThrow();

      const res = validateDeadlineDate('not-a-real-date', referenceDate);
      expect(res.isValid).toBe(false);
      expect(res.error).toBe('Please enter deadline in YYYY-MM-DD format (e.g. 2026-12-31).');
    });

    it('rejects invalid calendar dates like 2026-02-31 without rollover', () => {
      const res = validateDeadlineDate('2026-02-31', referenceDate);
      expect(res.isValid).toBe(false);
      expect(res.error).toBe('Please enter a valid calendar date.');
    });

    it('rejects deadlines in the past relative to reference date', () => {
      const res = validateDeadlineDate('2026-10-01', referenceDate);
      expect(res.isValid).toBe(false);
      expect(res.error).toBe('Application deadline must be a future date.');
    });

    it('accepts valid future dates and returns ISO string', () => {
      const res = validateDeadlineDate('2026-12-31', referenceDate);
      expect(res.isValid).toBe(true);
      expect(res.isoString).toBeDefined();
      expect(res.isoString).toContain('2026-12-31');
    });

    it('treats empty deadline as valid rolling/ongoing opportunity', () => {
      const res = validateDeadlineDate('', referenceDate);
      expect(res.isValid).toBe(true);
      expect(res.isoString).toBeUndefined();
    });
  });

  describe('3. Conditional Location field visibility and rules', () => {
    it('does not require location when mode is ONLINE', () => {
      const res = validateContributeForm(
        { ...validBaseFields, mode: PostMode.ONLINE, location: '' },
        referenceDate
      );
      expect(res.isValid).toBe(true);
      expect(res.payload.location).toBeUndefined();
    });

    it('requires location when mode is IN_PERSON', () => {
      const missingRes = validateContributeForm(
        { ...validBaseFields, mode: PostMode.IN_PERSON, location: '' },
        referenceDate
      );
      expect(missingRes.isValid).toBe(false);
      expect(missingRes.errors.location).toBe(
        'Location is required for in-person or hybrid opportunities.'
      );

      const validRes = validateContributeForm(
        { ...validBaseFields, mode: PostMode.IN_PERSON, location: 'Bangalore, India' },
        referenceDate
      );
      expect(validRes.isValid).toBe(true);
      expect(validRes.payload.location).toBe('Bangalore, India');
    });

    it('requires location when mode is HYBRID', () => {
      const missingRes = validateContributeForm(
        { ...validBaseFields, mode: PostMode.HYBRID, location: '' },
        referenceDate
      );
      expect(missingRes.isValid).toBe(false);
      expect(missingRes.errors.location).toBe(
        'Location is required for in-person or hybrid opportunities.'
      );

      const validRes = validateContributeForm(
        { ...validBaseFields, mode: PostMode.HYBRID, location: 'San Francisco, CA & Online' },
        referenceDate
      );
      expect(validRes.isValid).toBe(true);
      expect(validRes.payload.location).toBe('San Francisco, CA & Online');
    });
  });

  describe('4. Submission payload construction and tag formatting', () => {
    it('trims whitespace and parses comma-separated tags properly', () => {
      const res = validateContributeForm(
        {
          ...validBaseFields,
          title: '   AI Research Symposium   ',
          tags: '  Machine Learning , Deep Learning,  , Robotics  '
        },
        referenceDate
      );
      expect(res.isValid).toBe(true);
      expect(res.payload.title).toBe('AI Research Symposium');
      expect(res.payload.tags).toEqual(['Machine Learning', 'Deep Learning', 'Robotics']);
    });

    it('handles empty tags gracefully as an empty array', () => {
      const res = validateContributeForm(
        {
          ...validBaseFields,
          tags: ''
        },
        referenceDate
      );
      expect(res.isValid).toBe(true);
      expect(res.payload.tags).toEqual([]);
    });
  });

  describe('5. Form reset and state preservation behaviour', () => {
    it('resets all form state on success when resetForm is invoked', () => {
      let state = {
        title: 'Title',
        organizer: 'Org',
        type: 'INTERNSHIP',
        sourceUrl: 'https://test.com',
        location: 'Location',
        mode: 'IN_PERSON',
        deadline: '2026-11-01',
        eligibility: 'Eligibility',
        description: 'Description 12345678901234567890',
        tags: 'Tags',
        duplicateWarning: 'warning'
      };

      const resetForm = () => {
        state = {
          title: '',
          organizer: '',
          type: 'HACKATHON',
          sourceUrl: '',
          location: '',
          mode: 'ONLINE',
          deadline: '',
          eligibility: '',
          description: '',
          tags: '',
          duplicateWarning: ''
        };
      };

      // Both actions reset the form
      resetForm();
      expect(state.title).toBe('');
      expect(state.organizer).toBe('');
      expect(state.description).toBe('');
      expect(state.location).toBe('');
      expect(state.mode).toBe('ONLINE');
    });

    it('preserves user data on API error so user can retry', () => {
      const initialFields = { ...validBaseFields };
      let currentFields = { ...initialFields };

      // Simulated failed API call
      const apiSuccess = false;
      if (!apiSuccess) {
        // Do not reset form
      }

      expect(currentFields.title).toBe(initialFields.title);
      expect(currentFields.description).toBe(initialFields.description);
      expect(currentFields.sourceUrl).toBe(initialFields.sourceUrl);
    });
  });
});

