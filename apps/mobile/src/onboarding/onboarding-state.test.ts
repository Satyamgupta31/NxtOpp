import { UserRole, UserStatus } from '@nxtopp/shared';
import {
  INITIAL_ONBOARDING_DRAFT,
  buildUpdateProfilePayload,
  createInitialDraftFromUser,
  isProfileSetupComplete,
  validateStep
} from './onboarding-state';

describe('onboarding-state', () => {
  const emptyUser: any = {
    id: 'user-1',
    name: 'New Student',
    email: 'student@example.com',
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
    profile: {
      id: 'prof-1',
      userId: 'user-1',
      degree: null,
      department: null,
      academicYear: null,
      location: null,
      skills: [],
      interests: [],
      careerInterests: [],
      bio: null
    }
  };

  const completedUser: any = {
    id: 'user-2',
    name: 'Returning Student',
    email: 'returning@example.com',
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
    profile: {
      id: 'prof-2',
      userId: 'user-2',
      institutionId: '11111111-1111-1111-1111-111111111111',
      institution: {
        id: '11111111-1111-1111-1111-111111111111',
        name: 'Indian Institute of Technology, Madras',
        domain: 'iitm.ac.in',
        location: 'Chennai, India',
        status: 'ACTIVE'
      },
      degree: 'B.Tech',
      department: 'Computer Science & Engineering',
      academicYear: '3rd Year (Junior)',
      location: 'Chennai, India',
      skills: ['Python', 'TypeScript', 'PyTorch'],
      interests: ['Internships & Co-ops', 'Hackathons & Buildathons'],
      careerInterests: ['Software Engineering', 'AI & Machine Learning'],
      bio: 'Junior interested in distributed AI systems.'
    }
  };

  describe('isProfileSetupComplete', () => {
    it('returns false for null user or user without profile', () => {
      expect(isProfileSetupComplete(null)).toBe(false);
      expect(isProfileSetupComplete({ id: 'u' } as any)).toBe(false);
    });

    it('returns false for newly registered student with blank profile fields', () => {
      expect(isProfileSetupComplete(emptyUser)).toBe(false);
    });

    it('returns false if student has degree but no skills or interests', () => {
      const partialUser = {
        ...emptyUser,
        profile: {
          ...emptyUser.profile,
          degree: 'B.Tech',
          department: 'Computer Science',
          skills: [],
          interests: [],
          careerInterests: []
        }
      };
      expect(isProfileSetupComplete(partialUser)).toBe(false);
    });

    it('returns false if student has skills but no academic identity', () => {
      const partialUser = {
        ...emptyUser,
        profile: {
          ...emptyUser.profile,
          degree: null,
          department: null,
          skills: ['Python'],
          interests: [],
          careerInterests: []
        }
      };
      expect(isProfileSetupComplete(partialUser)).toBe(false);
    });

    it('returns true for student with completed academic identity and skills', () => {
      expect(isProfileSetupComplete(completedUser)).toBe(true);
    });
  });

  describe('createInitialDraftFromUser', () => {
    it('creates default draft when user profile is empty', () => {
      const draft = createInitialDraftFromUser(emptyUser);
      expect(draft.step).toBe(1);
      expect(draft.degree).toBe('');
      expect(draft.department).toBe('');
      expect(draft.skills).toEqual([]);
    });

    it('prefills draft fields from existing user profile', () => {
      const draft = createInitialDraftFromUser(completedUser);
      expect(draft.degree).toBe('B.Tech');
      expect(draft.department).toBe('Computer Science & Engineering');
      expect(draft.skills).toContain('Python');
      expect(draft.skills).toContain('TypeScript');
      expect(draft.institutionName).toBe('Indian Institute of Technology, Madras');
    });
  });

  describe('validateStep', () => {
    it('step 1 (Welcome) is always valid', () => {
      const res = validateStep(1, INITIAL_ONBOARDING_DRAFT);
      expect(res.isValid).toBe(true);
      expect(res.errors).toEqual({});
    });

    it('step 2 requires degree and department', () => {
      const invalid = validateStep(2, INITIAL_ONBOARDING_DRAFT);
      expect(invalid.isValid).toBe(false);
      expect(invalid.errors.degree).toBeDefined();
      expect(invalid.errors.department).toBeDefined();

      const validDraft = {
        ...INITIAL_ONBOARDING_DRAFT,
        degree: 'B.Tech',
        department: 'Electrical Engineering'
      };
      const valid = validateStep(2, validDraft);
      expect(valid.isValid).toBe(true);
    });

    it('step 2 enforces character length constraints', () => {
      const longDraft = {
        ...INITIAL_ONBOARDING_DRAFT,
        degree: 'A'.repeat(105),
        department: 'B'.repeat(105),
        academicYear: 'C'.repeat(25),
        location: 'D'.repeat(105)
      };
      const res = validateStep(2, longDraft);
      expect(res.isValid).toBe(false);
      expect(res.errors.degree).toBeDefined();
      expect(res.errors.department).toBeDefined();
      expect(res.errors.academicYear).toBeDefined();
      expect(res.errors.location).toBeDefined();
    });

    it('step 3 requires at least 1 skill', () => {
      const invalid = validateStep(3, INITIAL_ONBOARDING_DRAFT);
      expect(invalid.isValid).toBe(false);
      expect(invalid.errors.skills).toBeDefined();

      const valid = validateStep(3, {
        ...INITIAL_ONBOARDING_DRAFT,
        skills: ['Python']
      });
      expect(valid.isValid).toBe(true);
    });

    it('step 4 requires at least 1 interest or career focus', () => {
      const invalid = validateStep(4, INITIAL_ONBOARDING_DRAFT);
      expect(invalid.isValid).toBe(false);
      expect(invalid.errors.interests).toBeDefined();

      const valid = validateStep(4, {
        ...INITIAL_ONBOARDING_DRAFT,
        interests: ['Hackathons & Buildathons']
      });
      expect(valid.isValid).toBe(true);
    });

    it('step 6 validates bio max length of 500 characters', () => {
      const invalid = validateStep(6, {
        ...INITIAL_ONBOARDING_DRAFT,
        bio: 'X'.repeat(501)
      });
      expect(invalid.isValid).toBe(false);
      expect(invalid.errors.bio).toBeDefined();

      const valid = validateStep(6, {
        ...INITIAL_ONBOARDING_DRAFT,
        bio: 'Passionate student researcher.'
      });
      expect(valid.isValid).toBe(true);
    });
  });

  describe('buildUpdateProfilePayload', () => {
    it('produces payload matching server updateProfileSchema', () => {
      const draft = {
        ...INITIAL_ONBOARDING_DRAFT,
        institutionId: '11111111-1111-1111-1111-111111111111',
        degree: '  B.Tech  ',
        department: '  Computer Science  ',
        academicYear: '  3rd Year  ',
        location: '  Bengaluru, India  ',
        skills: ['React Native', 'TypeScript'],
        interests: ['Internships & Co-ops'],
        careerInterests: ['Software Engineering'],
        preferredModes: ['ONLINE', 'HYBRID'],
        learningGoals: ['Ship AI product'],
        bio: '  Junior dev  '
      };

      const payload = buildUpdateProfilePayload(draft);
      expect(payload.institutionId).toBe('11111111-1111-1111-1111-111111111111');
      expect(payload.degree).toBe('B.Tech');
      expect(payload.department).toBe('Computer Science');
      expect(payload.academicYear).toBe('3rd Year');
      expect(payload.location).toBe('Bengaluru, India');
      expect(payload.skills).toEqual(['React Native', 'TypeScript']);
      expect(payload.interests).toEqual(['Internships & Co-ops']);
      expect(payload.careerInterests).toContain('Software Engineering');
      expect(payload.careerInterests).toContain('Mode: ONLINE');
      expect(payload.careerInterests).toContain('Mode: HYBRID');
      expect(payload.careerInterests).toContain('Goal: Ship AI product');
      expect(payload.bio).toBe('Junior dev');
    });
  });
});

