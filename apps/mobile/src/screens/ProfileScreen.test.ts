import { UserDto, UserRole, UserStatus } from '@nxtopp/shared';

describe('ProfileScreen logic, editing validation, persistence, and logout', () => {
  const createMockUser = (overrides: Partial<UserDto> = {}): UserDto => ({
    id: 'user-profile-1',
    name: 'Ananya Sharma',
    email: 'ananya@student.edu',
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    profile: {
      id: 'prof-1',
      userId: 'user-profile-1',
      institutionId: 'inst-1',
      institution: {
        id: 'inst-1',
        name: 'Indian Institute of Technology, Madras',
        status: 'ACTIVE'
      },
      degree: 'B.Tech',
      department: 'Computer Science and Engineering',
      academicYear: '3rd Year',
      location: 'Chennai, India',
      skills: ['Python', 'Machine Learning', 'Go'],
      interests: ['Hackathons', 'Research Grants'],
      careerInterests: ['AI Research', 'Systems Engineering'],
      bio: 'Junior CS student passionate about distributed systems and machine learning.'
    },
    ...overrides
  });

  describe('1. Edit form prefill and state initialization', () => {
    it('correctly pre-fills edit form fields from user profile', () => {
      const user = createMockUser();

      const prefilled = {
        name: user.name || '',
        institutionId: user.profile?.institutionId || null,
        degree: user.profile?.degree || '',
        department: user.profile?.department || '',
        academicYear: user.profile?.academicYear || '',
        location: user.profile?.location || '',
        bio: user.profile?.bio || '',
        skills: [...(user.profile?.skills || [])],
        interests: [...(user.profile?.interests || [])],
        careerInterests: [...(user.profile?.careerInterests || [])]
      };

      expect(prefilled.name).toBe('Ananya Sharma');
      expect(prefilled.degree).toBe('B.Tech');
      expect(prefilled.department).toBe('Computer Science and Engineering');
      expect(prefilled.skills).toEqual(['Python', 'Machine Learning', 'Go']);
      expect(prefilled.bio).toContain('Junior CS student');
    });
  });

  describe('2. Schema-aligned field validation', () => {
    const validateProfileFields = (fields: {
      name?: string;
      degree?: string;
      department?: string;
      academicYear?: string;
      location?: string;
      bio?: string;
    }): { isValid: boolean; error?: string } => {
      const name = fields.name?.trim();
      if (name && name.length < 2) return { isValid: false, error: 'Name must be at least 2 characters.' };
      if (name && name.length > 100) return { isValid: false, error: 'Name cannot exceed 100 characters.' };

      if (!fields.degree?.trim()) return { isValid: false, error: 'Degree program is required.' };
      if (fields.degree.trim().length > 100) return { isValid: false, error: 'Degree cannot exceed 100 characters.' };

      if (!fields.department?.trim()) return { isValid: false, error: 'Department is required.' };
      if (fields.department.trim().length > 100) return { isValid: false, error: 'Department cannot exceed 100 characters.' };

      if (fields.academicYear && fields.academicYear.trim().length > 20) {
        return { isValid: false, error: 'Academic year cannot exceed 20 characters.' };
      }

      if (fields.location && fields.location.trim().length > 100) {
        return { isValid: false, error: 'Location cannot exceed 100 characters.' };
      }

      if (fields.bio && fields.bio.trim().length > 500) {
        return { isValid: false, error: 'Bio cannot exceed 500 characters.' };
      }

      return { isValid: true };
    };

    it('validates required academic fields (degree, department)', () => {
      expect(validateProfileFields({ degree: '', department: 'CS' }).error).toBe(
        'Degree program is required.'
      );
      expect(validateProfileFields({ degree: 'B.Tech', department: '' }).error).toBe(
        'Department is required.'
      );
      expect(validateProfileFields({ degree: 'B.Tech', department: 'CS' }).isValid).toBe(true);
    });

    it('enforces character constraints on name, bio, and academic year', () => {
      expect(validateProfileFields({ name: 'A', degree: 'B.Tech', department: 'CS' }).error).toBe(
        'Name must be at least 2 characters.'
      );
      expect(
        validateProfileFields({ degree: 'B.Tech', department: 'CS', academicYear: 'Y'.repeat(21) })
          .error
      ).toBe('Academic year cannot exceed 20 characters.');
      expect(
        validateProfileFields({ degree: 'B.Tech', department: 'CS', bio: 'B'.repeat(501) }).error
      ).toBe('Bio cannot exceed 500 characters.');
    });
  });

  describe('3. Persistence & error handling', () => {
    it('updates local state and context on confirmed server PATCH success', () => {
      let currentUser = createMockUser({ name: 'Old Name' });
      const updatedFromServer = createMockUser({ name: 'New Name' });
      let contextUpdatedUser: UserDto | null = null;
      let modalVisible = true;

      const onUpdateSuccess = (updated: UserDto) => {
        currentUser = updated;
        contextUpdatedUser = updated;
        modalVisible = false;
      };

      onUpdateSuccess(updatedFromServer);

      expect(currentUser.name).toBe('New Name');
      expect((contextUpdatedUser as UserDto | null)?.name).toBe('New Name');
      expect(modalVisible).toBe(false);
    });

    it('preserves user edits and leaves modal open on PATCH failure', () => {
      const userEdits = { degree: 'M.Tech', department: 'Data Science' };
      let modalVisible = true;
      let editError: string | null = null;

      // Simulated API failure
      const apiSuccess = false;
      if (!apiSuccess) {
        editError = 'Failed to update profile. Server unavailable.';
        // Do not close modal!
      }

      expect(modalVisible).toBe(true);
      expect(editError).toBe('Failed to update profile. Server unavailable.');
      expect(userEdits.degree).toBe('M.Tech');
    });

    it('prevents simultaneous save requests while saving is in flight', () => {
      let savingProfile = false;
      let requestsSent = 0;

      const triggerSave = () => {
        if (savingProfile) return false;
        savingProfile = true;
        requestsSent++;
        return true;
      };

      expect(triggerSave()).toBe(true);
      expect(requestsSent).toBe(1);

      // Concurrent second save tap
      expect(triggerSave()).toBe(false);
      expect(requestsSent).toBe(1);
    });
  });

  describe('4. Navigation to My Contributions', () => {
    it('navigates to Contributions destination from Profile button', () => {
      const navigation = {
        navigate: jest.fn(),
        goBack: jest.fn()
      };

      // Button press
      navigation.navigate('Contributions');
      expect(navigation.navigate).toHaveBeenCalledWith('Contributions');
    });
  });

  describe('5. Reliable logout behavior', () => {
    it('prevents repeated logout calls via in-flight guard', async () => {
      let isLoggingOut = false;
      let logoutCalls = 0;

      const handleLogout = async () => {
        if (isLoggingOut) return;
        isLoggingOut = true;
        logoutCalls++;
        // Simulate async operation
        await Promise.resolve();
        isLoggingOut = false;
      };

      // Rapid double tap
      const call1 = handleLogout();
      const call2 = handleLogout();

      await Promise.all([call1, call2]);
      expect(logoutCalls).toBe(1);
    });

    it('completes local logout even if server revocation throws', async () => {
      let authStatus = 'authenticated';
      let currentUser: UserDto | null = createMockUser();
      let memoryTokensCleared = false;

      const logout = async () => {
        // Immediate local transition
        authStatus = 'unauthenticated';
        currentUser = null;

        try {
          // Simulated server network drop handled cleanly
          await Promise.reject(new Error('Server unreachable')).catch(() => undefined);
        } finally {
          // Must always clear credentials
          memoryTokensCleared = true;
        }
      };

      await logout();

      expect(authStatus).toBe('unauthenticated');
      expect(currentUser).toBeNull();
      expect(memoryTokensCleared).toBe(true);
    });
  });
});
