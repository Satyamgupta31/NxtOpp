import { UserDto } from '@nxtopp/shared';

export interface OnboardingDraft {
  step: number; // 1 to 7
  institutionId: string | null;
  institutionName: string;
  customInstitutionName: string;
  degree: string;
  department: string;
  academicYear: string;
  semester: string;
  graduationYear: string;
  location: string;
  skills: string[];
  interests: string[];
  careerInterests: string[];
  preferredModes: string[];
  locationPreference: string;
  learningGoals: string[];
  bio: string;
}

export const INITIAL_ONBOARDING_DRAFT: OnboardingDraft = {
  step: 1,
  institutionId: null,
  institutionName: '',
  customInstitutionName: '',
  degree: '',
  department: '',
  academicYear: '',
  semester: '',
  graduationYear: '',
  location: '',
  skills: [],
  interests: [],
  careerInterests: [],
  preferredModes: ['ONLINE'],
  locationPreference: '',
  learningGoals: [],
  bio: ''
};

export function createInitialDraftFromUser(user: UserDto | null): OnboardingDraft {
  if (!user || !user.profile) {
    return { ...INITIAL_ONBOARDING_DRAFT };
  }

  const profile = user.profile;
  return {
    step: 1,
    institutionId: profile.institutionId || null,
    institutionName: profile.institution?.name || '',
    customInstitutionName: '',
    degree: profile.degree || '',
    department: profile.department || '',
    academicYear: profile.academicYear || '',
    semester: '',
    graduationYear: '',
    location: profile.location || '',
    skills: Array.isArray(profile.skills) ? [...profile.skills] : [],
    interests: Array.isArray(profile.interests) ? [...profile.interests] : [],
    careerInterests: Array.isArray(profile.careerInterests)
      ? profile.careerInterests.filter((c) => !c.startsWith('Mode:') && !c.startsWith('Goal:'))
      : [],
    preferredModes: Array.isArray(profile.careerInterests)
      ? profile.careerInterests
          .filter((c) => c.startsWith('Mode: '))
          .map((c) => c.replace('Mode: ', ''))
      : ['ONLINE'],
    locationPreference: '',
    learningGoals: Array.isArray(profile.careerInterests)
      ? profile.careerInterests
          .filter((c) => c.startsWith('Goal: '))
          .map((c) => c.replace('Goal: ', ''))
      : [],
    bio: profile.bio || ''
  };
}

export function isProfileSetupComplete(user: UserDto | null): boolean {
  if (!user || !user.profile) return false;
  const { profile } = user;
  const hasAcademicIdentity = Boolean(profile.degree?.trim() || profile.department?.trim());
  const hasSkillsOrInterests =
    (Array.isArray(profile.skills) && profile.skills.length > 0) ||
    (Array.isArray(profile.interests) && profile.interests.length > 0) ||
    (Array.isArray(profile.careerInterests) && profile.careerInterests.length > 0);

  return Boolean(hasAcademicIdentity && hasSkillsOrInterests);
}

export interface StepValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

export function validateStep(step: number, draft: OnboardingDraft): StepValidationResult {
  const errors: Record<string, string> = {};

  if (step === 2) {
    if (!draft.degree.trim()) {
      errors.degree = 'Please select or enter your degree program';
    } else if (draft.degree.length > 100) {
      errors.degree = 'Degree cannot exceed 100 characters';
    }

    if (!draft.department.trim()) {
      errors.department = 'Please select or enter your department or major';
    } else if (draft.department.length > 100) {
      errors.department = 'Department cannot exceed 100 characters';
    }

    if (draft.academicYear.length > 20) {
      errors.academicYear = 'Academic year cannot exceed 20 characters';
    }

    if (draft.location.length > 100) {
      errors.location = 'Location cannot exceed 100 characters';
    }
  }

  if (step === 3) {
    if (draft.skills.length === 0) {
      errors.skills = 'Please select or add at least 1 skill';
    }
  }

  if (step === 4) {
    if (draft.interests.length === 0 && draft.careerInterests.length === 0) {
      errors.interests = 'Please select at least 1 opportunity type or career interest';
    }
  }

  if (step === 6) {
    if (draft.bio.length > 500) {
      errors.bio = 'Bio cannot exceed 500 characters';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}

export function buildUpdateProfilePayload(draft: OnboardingDraft) {
  // Consolidate careerInterests with modes and goals cleanly
  const combinedCareerInterests = Array.from(
    new Set([
      ...draft.careerInterests,
      ...draft.preferredModes.map((m) => `Mode: ${m}`),
      ...draft.learningGoals.map((g) => `Goal: ${g}`)
    ])
  );

  return {
    institutionId: draft.institutionId || null,
    degree: draft.degree.trim() || null,
    department: draft.department.trim() || null,
    academicYear: draft.academicYear.trim() || null,
    location: draft.location.trim() || (draft.locationPreference ? draft.locationPreference.trim() : null),
    skills: draft.skills,
    interests: draft.interests,
    careerInterests: combinedCareerInterests,
    bio: draft.bio.trim() || null
  };
}

