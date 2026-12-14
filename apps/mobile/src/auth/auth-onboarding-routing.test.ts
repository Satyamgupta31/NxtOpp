import { isProfileSetupComplete } from '../onboarding/onboarding-state';
import { UserRole, UserStatus, UserDto } from '@nxtopp/shared';

describe('auth-onboarding-routing logic', () => {
  const newStudent: UserDto = {
    id: 'student-new-1',
    name: 'New Student',
    email: 'new@example.com',
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
    profile: {
      id: 'prof-1',
      userId: 'student-new-1',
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

  const returningStudent: UserDto = {
    id: 'student-returning-1',
    name: 'Returning Student',
    email: 'returning@example.com',
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
    profile: {
      id: 'prof-2',
      userId: 'student-returning-1',
      degree: 'B.Tech',
      department: 'Computer Science',
      academicYear: '2nd Year',
      location: 'Bengaluru, India',
      skills: ['TypeScript', 'React Native'],
      interests: ['Internships & Co-ops'],
      careerInterests: ['Software Engineering'],
      bio: 'Enthusiastic mobile developer.'
    }
  };

  type ScreenTarget = 'RESTORING' | 'AUTH' | 'ONBOARDING' | 'STUDENT_SHELL';

  function resolveAppScreen(status: 'loading' | 'unauthenticated' | 'authenticated', user: UserDto | null): ScreenTarget {
    if (status === 'loading') {
      return 'RESTORING';
    }
    if (status === 'unauthenticated' || !user) {
      return 'AUTH';
    }
    if (!isProfileSetupComplete(user)) {
      return 'ONBOARDING';
    }
    return 'STUDENT_SHELL';
  }

  it('renders restoring screen while session restoration is in flight', () => {
    expect(resolveAppScreen('loading', null)).toBe('RESTORING');
    expect(resolveAppScreen('loading', newStudent)).toBe('RESTORING');
  });

  it('renders auth screens when unauthenticated', () => {
    expect(resolveAppScreen('unauthenticated', null)).toBe('AUTH');
  });

  it('routes first-time authenticated student with incomplete profile to onboarding', () => {
    expect(resolveAppScreen('authenticated', newStudent)).toBe('ONBOARDING');
  });

  it('routes returning student with completed profile directly to student shell (Home)', () => {
    expect(resolveAppScreen('authenticated', returningStudent)).toBe('STUDENT_SHELL');
  });

  it('transitions from onboarding to student shell once profile is updated', () => {
    // Initial state: new student
    expect(resolveAppScreen('authenticated', newStudent)).toBe('ONBOARDING');

    // After onboarding PATCH /me returns updated user
    const updatedStudent: UserDto = {
      ...newStudent,
      profile: {
        ...newStudent.profile!,
        degree: 'B.Tech',
        department: 'Electronics',
        skills: ['Embedded Systems', 'IoT']
      }
    };

    expect(resolveAppScreen('authenticated', updatedStudent)).toBe('STUDENT_SHELL');
  });

  it('transitions immediately to auth when user logs out from onboarding', () => {
    expect(resolveAppScreen('unauthenticated', null)).toBe('AUTH');
  });
});

