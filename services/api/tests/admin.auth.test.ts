import { ApiClient } from '../../../apps/web/src/lib/api';
import { UserRole, UserStatus } from '@nxtopp/shared';

describe('Admin Authentication & Session Flow Tests', () => {
  let originalFetch: typeof globalThis.fetch;
  let localStorageMock: Record<string, string>;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    localStorageMock = {};
    (globalThis as any).localStorage = {
      getItem: jest.fn((key: string) => localStorageMock[key] || null),
      setItem: jest.fn((key: string, val: string) => { localStorageMock[key] = val; }),
      removeItem: jest.fn((key: string) => { delete localStorageMock[key]; }),
      clear: jest.fn(() => { localStorageMock = {}; })
    };
    ApiClient.clearTokens();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete (globalThis as any).localStorage;
  });

  describe('1. Redirect URL Safety', () => {
    function sanitizeNextUrl(rawNext: unknown): string {
      const isSafePath =
        typeof rawNext === 'string' &&
        rawNext.startsWith('/') &&
        !rawNext.startsWith('//') &&
        !rawNext.startsWith('/\\');
      return isSafePath ? rawNext : '/';
    }

    it('permits valid internal paths', () => {
      expect(sanitizeNextUrl('/admin')).toBe('/admin');
      expect(sanitizeNextUrl('/admin/posts')).toBe('/admin/posts');
      expect(sanitizeNextUrl('/explore?tab=hackathons')).toBe('/explore?tab=hackathons');
      expect(sanitizeNextUrl('/saved')).toBe('/saved');
    });

    it('rejects protocol-relative open redirect vectors', () => {
      expect(sanitizeNextUrl('//evil.com')).toBe('/');
      expect(sanitizeNextUrl('//evil.com/phish')).toBe('/');
      expect(sanitizeNextUrl('///evil.com')).toBe('/');
    });

    it('rejects backslash open redirect vectors', () => {
      expect(sanitizeNextUrl('/\\evil.com')).toBe('/');
      expect(sanitizeNextUrl('/\\evil.com/path')).toBe('/');
    });

    it('rejects external absolute URLs and javascript pseudo-schemes', () => {
      expect(sanitizeNextUrl('https://evil.com')).toBe('/');
      expect(sanitizeNextUrl('http://evil.com/admin')).toBe('/');
      expect(sanitizeNextUrl('javascript:alert(1)')).toBe('/');
      expect(sanitizeNextUrl('data:text/html,evil')).toBe('/');
    });

    it('rejects non-string or empty inputs', () => {
      expect(sanitizeNextUrl(null)).toBe('/');
      expect(sanitizeNextUrl(undefined)).toBe('/');
      expect(sanitizeNextUrl('')).toBe('/');
      expect(sanitizeNextUrl(['/admin'])).toBe('/');
      expect(sanitizeNextUrl(123)).toBe('/');
    });
  });

  describe('2. Login & Session Restoration', () => {
    it('handles successful administrator login and stores token', async () => {
      globalThis.fetch = jest.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            accessToken: 'mock-admin-access-token',
            refreshToken: 'mock-admin-refresh-token',
            user: {
              id: 'admin-1',
              name: 'Platform Admin',
              email: 'admin@nxtopp.org',
              role: UserRole.ADMIN,
              status: UserStatus.ACTIVE
            }
          }
        })
      })) as any;

      const loginRes = await ApiClient.login({ email: 'admin@nxtopp.org', password: 'Password123!' });
      expect(loginRes.success).toBe(true);
      expect(loginRes.data?.accessToken).toBe('mock-admin-access-token');
      if (loginRes.data) {
        ApiClient.setTokens(loginRes.data.accessToken, loginRes.data.refreshToken);
      }
      expect(ApiClient.getAccessToken()).toBe('mock-admin-access-token');
    });

    it('handles login failure with invalid credentials', async () => {
      globalThis.fetch = jest.fn(async () => ({
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' }
        })
      })) as any;

      const loginRes = await ApiClient.login({ email: 'wrong@nxtopp.org', password: 'BadPassword' });
      expect(loginRes.success).toBe(false);
      expect(loginRes.error?.message).toBe('Invalid email or password');
      expect(ApiClient.getAccessToken()).toBeNull();
    });

    it('restores administrator profile via ApiClient.getMe()', async () => {
      ApiClient.setTokens('valid-admin-token');

      globalThis.fetch = jest.fn(async (_url: any, options: any) => {
        expect(options.headers.Authorization).toBe('Bearer valid-admin-token');
        return {
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              id: 'admin-1',
              name: 'Platform Admin',
              email: 'admin@nxtopp.org',
              role: UserRole.ADMIN,
              status: UserStatus.ACTIVE
            }
          })
        };
      }) as any;

      const meRes = await ApiClient.getMe();
      expect(meRes.success).toBe(true);
      expect(meRes.data?.role).toBe(UserRole.ADMIN);
      expect(meRes.data?.id).toBe('admin-1');
    });

    it('clears client tokens and cached user on invalid or expired session', async () => {
      ApiClient.setTokens('expired-token');

      // Refresh attempt also fails
      globalThis.fetch = jest.fn(async () => ({
        ok: false,
        status: 401,
        json: async () => ({
          success: false,
          error: { code: 'SESSION_REVOKED', message: 'Session expired or revoked' }
        })
      })) as any;

      const meRes = await ApiClient.getMe();
      expect(meRes.success).toBe(false);
      expect(ApiClient.getAccessToken()).toBeNull();
      expect((globalThis as any).localStorage.removeItem).toHaveBeenCalledWith('nxtopp_cached_user');
    });
  });

  describe('3. Admin Route Access Decision Rules', () => {
    function evaluateAdminAccess(user: { id: string; role: UserRole } | null, authLoading: boolean): {
      state: 'loading' | 'redirect_to_login' | 'forbidden' | 'authorized';
      destination?: string;
    } {
      if (authLoading) return { state: 'loading' };
      if (!user) return { state: 'redirect_to_login', destination: '/login?next=/admin' };
      if (user.role !== UserRole.ADMIN) return { state: 'forbidden' };
      return { state: 'authorized' };
    }

    it('shows loading state while auth is initializing without premature rejection', () => {
      const decision = evaluateAdminAccess(null, true);
      expect(decision.state).toBe('loading');
    });

    it('redirects unauthenticated visitor to login with next=/admin', () => {
      const decision = evaluateAdminAccess(null, false);
      expect(decision.state).toBe('redirect_to_login');
      expect(decision.destination).toBe('/login?next=/admin');
    });

    it('forbids authenticated non-admin student user', () => {
      const studentUser = { id: 'student-1', role: UserRole.USER };
      const decision = evaluateAdminAccess(studentUser, false);
      expect(decision.state).toBe('forbidden');
    });

    it('forbids authenticated ambassador without admin role', () => {
      const ambUser = { id: 'amb-1', role: UserRole.AMBASSADOR };
      const decision = evaluateAdminAccess(ambUser, false);
      expect(decision.state).toBe('forbidden');
    });

    it('authorizes authenticated administrator to access console', () => {
      const adminUser = { id: 'admin-1', role: UserRole.ADMIN };
      const decision = evaluateAdminAccess(adminUser, false);
      expect(decision.state).toBe('authorized');
    });
  });

  describe('4. Client-Side Self-Suspension Guard', () => {
    function canToggleUser(adminUser: { id: string }, targetUser: { id: string; status: UserStatus }): {
      allowed: boolean;
      blockedReason?: string;
    } {
      if (targetUser.id === adminUser.id && targetUser.status === UserStatus.ACTIVE) {
        return { allowed: false, blockedReason: 'Your administrator account cannot be suspended.' };
      }
      return { allowed: true };
    }

    it('blocks an acting admin from suspending their own active account on the client', () => {
      const admin = { id: 'admin-1' };
      const target = { id: 'admin-1', status: UserStatus.ACTIVE };
      const check = canToggleUser(admin, target);
      expect(check.allowed).toBe(false);
      expect(check.blockedReason).toBe('Your administrator account cannot be suspended.');
    });

    it('permits an admin to suspend another active user account', () => {
      const admin = { id: 'admin-1' };
      const target = { id: 'user-2', status: UserStatus.ACTIVE };
      const check = canToggleUser(admin, target);
      expect(check.allowed).toBe(true);
    });

    it('permits an admin to reactivate another suspended user account', () => {
      const admin = { id: 'admin-1' };
      const target = { id: 'user-2', status: UserStatus.SUSPENDED };
      const check = canToggleUser(admin, target);
      expect(check.allowed).toBe(true);
    });
  });
});
