jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }), { virtual: true });
jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WhenUnlockedThisDeviceOnly' },
  getGenericPassword: jest.fn(async () => false),
  setGenericPassword: jest.fn(async () => true),
  resetGenericPassword: jest.fn(async () => true)
}), { virtual: true });

import { ApiClient } from '../../../apps/web/src/lib/api';
import {
  MobileApi,
  setAuthToken,
  getAuthToken,
  setTokens as setMobileTokens,
  getRefreshToken as getMobileRefreshToken,
  clearTokens as clearMobileTokens
} from '../../../apps/mobile/src/services/api';

describe('Client Single-Flight Refresh Tests', () => {
  describe('Web ApiClient Single-Flight Refresh', () => {
    let originalFetch: typeof globalThis.fetch;

    beforeEach(() => {
      originalFetch = globalThis.fetch;
      ApiClient.clearTokens();
    });

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it('deduplicates concurrent 401s into exactly one /auth/refresh call and retries all requests', async () => {
      let refreshCallCount = 0;
      let request1Attempts = 0;
      let request2Attempts = 0;
      let request3Attempts = 0;

      ApiClient.setTokens('initial-expired-access-token');

      globalThis.fetch = jest.fn(async (url: any, options: any) => {
        const urlStr = String(url);

        if (urlStr.includes('/auth/refresh')) {
          refreshCallCount++;
          // Simulate some latency for refresh
          await new Promise((r) => setTimeout(r, 20));
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                accessToken: 'new-refreshed-token',
                user: { id: 'u1', name: 'User 1', email: 'u1@example.com', role: 'USER', status: 'ACTIVE' }
              }
            })
          } as any;
        }

        if (urlStr.includes('/posts/1')) {
          request1Attempts++;
          if (request1Attempts === 1) {
            return {
              ok: false,
              status: 401,
              json: async () => ({ success: false, error: { code: 'INVALID_SESSION' } })
            } as any;
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { id: '1', title: 'Post 1' } })
          } as any;
        }

        if (urlStr.includes('/posts/2')) {
          request2Attempts++;
          if (request2Attempts === 1) {
            return {
              ok: false,
              status: 401,
              json: async () => ({ success: false, error: { code: 'INVALID_SESSION' } })
            } as any;
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { id: '2', title: 'Post 2' } })
          } as any;
        }

        if (urlStr.includes('/me')) {
          request3Attempts++;
          if (request3Attempts === 1) {
            return {
              ok: false,
              status: 401,
              json: async () => ({ success: false, error: { code: 'INVALID_SESSION' } })
            } as any;
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { id: 'u1', name: 'User 1' } })
          } as any;
        }

        throw new Error(`Unhandled URL: ${urlStr}`);
      });

      // Fire 3 concurrent requests that all fail with 401 initially
      const [res1, res2, res3] = await Promise.all([
        ApiClient.getPostById('1'),
        ApiClient.getPostById('2'),
        ApiClient.getMe()
      ]);

      // Exactly ONE refresh request must have been made
      expect(refreshCallCount).toBe(1);

      // All 3 requests should succeed on retry
      expect(res1.success).toBe(true);
      expect((res1.data as any).id).toBe('1');

      expect(res2.success).toBe(true);
      expect((res2.data as any).id).toBe('2');

      expect(res3.success).toBe(true);
      expect((res3.data as any).id).toBe('u1');

      // Each original request should have executed twice (initial 401 + retry)
      expect(request1Attempts).toBe(2);
      expect(request2Attempts).toBe(2);
      expect(request3Attempts).toBe(2);

      // In-memory token should now be the new refreshed token
      expect(ApiClient.getAccessToken()).toBe('new-refreshed-token');
    });

    it('clears client authentication state when refresh fails and does not retry waiting requests', async () => {
      let refreshCallCount = 0;
      let requestAttempts = 0;

      ApiClient.setTokens('expired-token');

      globalThis.fetch = jest.fn(async (url: any) => {
        const urlStr = String(url);

        if (urlStr.includes('/auth/refresh')) {
          refreshCallCount++;
          return {
            ok: false,
            status: 401,
            json: async () => ({
              success: false,
              error: { code: 'REFRESH_TOKEN_REUSED', message: 'Session no longer valid' }
            })
          } as any;
        }

        requestAttempts++;
        return {
          ok: false,
          status: 401,
          json: async () => ({ success: false, error: { code: 'INVALID_SESSION' } })
        } as any;
      });

      const [res1, res2] = await Promise.all([
        ApiClient.getMe(),
        ApiClient.getPostById('10')
      ]);

      expect(refreshCallCount).toBe(1);
      expect(res1.success).toBe(false);
      expect(res2.success).toBe(false);

      // Auth state should be wiped
      expect(ApiClient.getAccessToken()).toBeNull();
      // Since refresh failed, neither request retried
      expect(requestAttempts).toBe(2);
    });

    it('prevents infinite retry loop when a retried request still returns 401', async () => {
      let refreshCallCount = 0;
      let requestAttempts = 0;

      ApiClient.setTokens('valid-looking-token');

      globalThis.fetch = jest.fn(async (url: any) => {
        const urlStr = String(url);

        if (urlStr.includes('/auth/refresh')) {
          refreshCallCount++;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { accessToken: 'new-token', user: { id: 'u1' } }
            })
          } as any;
        }

        // Target endpoint ALWAYS returns 401, even on retry
        requestAttempts++;
        return {
          ok: false,
          status: 401,
          json: async () => ({ success: false, error: { code: 'ACCOUNT_SUSPENDED' } })
        } as any;
      });

      const res = await ApiClient.getMe();

      expect(refreshCallCount).toBe(1);
      // Attempted initial request (1) + retry (1) = 2. Never looped!
      expect(requestAttempts).toBe(2);
      expect(res.success).toBe(false);
    });

    it('retries immediately without a second refresh if token was already refreshed by an earlier request', async () => {
      let refreshCallCount = 0;
      let requestAttempts = 0;

      // Simulate Request A was sent with old token
      ApiClient.setTokens('old-token');

      globalThis.fetch = jest.fn(async (url: any, options: any) => {
        const urlStr = String(url);
        if (urlStr.includes('/auth/refresh')) {
          refreshCallCount++;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { accessToken: 'new-token', user: { id: 'u1' } }
            })
          } as any;
        }

        requestAttempts++;
        // If request header has old token, simulate that another request updated ApiClient tokens in the background
        const authHeader = options?.headers?.['Authorization'];
        if (authHeader === 'Bearer old-token') {
          // Meanwhile, token was updated in ApiClient
          ApiClient.setTokens('new-token');
          return {
            ok: false,
            status: 401,
            json: async () => ({ success: false, error: { code: 'INVALID_SESSION' } })
          } as any;
        }

        // Retry with new token succeeds
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { id: 'u1' } })
        } as any;
      });

      const res = await ApiClient.getMe();

      expect(res.success).toBe(true);
      // Because ApiClient.getAccessToken() changed from 'old-token' to 'new-token',
      // the stale 401 retried directly without calling /auth/refresh!
      expect(refreshCallCount).toBe(0);
      expect(requestAttempts).toBe(2);
    });
  });

  describe('Mobile MobileApi Single-Flight Refresh', () => {
    let originalFetch: typeof globalThis.fetch;

    beforeEach(() => {
      originalFetch = globalThis.fetch;
      clearMobileTokens();
    });

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it('deduplicates concurrent 401s into exactly one refresh call and retries all requests', async () => {
      let refreshCallCount = 0;
      let request1Attempts = 0;
      let request2Attempts = 0;

      setMobileTokens('expired-access-token', 'valid-refresh-token');

      globalThis.fetch = jest.fn(async (url: any, options: any) => {
        const urlStr = String(url);

        if (urlStr.includes('/auth/refresh')) {
          refreshCallCount++;
          const body = JSON.parse(options.body);
          expect(body.refreshToken).toBe('valid-refresh-token');

          await new Promise((r) => setTimeout(r, 20));
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                accessToken: 'new-mobile-access',
                refreshToken: 'new-mobile-refresh',
                user: { id: 'u1' }
              }
            })
          } as any;
        }

        if (urlStr.includes('/me/saved')) {
          request1Attempts++;
          if (request1Attempts === 1) {
            return {
              ok: false,
              status: 401,
              json: async () => ({ success: false, error: { code: 'INVALID_SESSION' } })
            } as any;
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: [] })
          } as any;
        }

        if (urlStr.includes('/me')) {
          request2Attempts++;
          if (request2Attempts === 1) {
            return {
              ok: false,
              status: 401,
              json: async () => ({ success: false, error: { code: 'INVALID_SESSION' } })
            } as any;
          }
          return {
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { id: 'u1' } })
          } as any;
        }

        throw new Error(`Unhandled: ${urlStr}`);
      });

      const [res1, res2] = await Promise.all([
        MobileApi.getSavedPosts(),
        MobileApi.getMe()
      ]);

      expect(refreshCallCount).toBe(1);
      expect(res1.success).toBe(true);
      expect(res2.success).toBe(true);

      expect(getAuthToken()).toBe('new-mobile-access');
      expect(getMobileRefreshToken()).toBe('new-mobile-refresh');
      expect(request1Attempts).toBe(2);
      expect(request2Attempts).toBe(2);
    });

    it('clears mobile tokens when refresh fails and stops retrying', async () => {
      let refreshCallCount = 0;

      setMobileTokens('expired-access', 'invalid-refresh');

      globalThis.fetch = jest.fn(async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes('/auth/refresh')) {
          refreshCallCount++;
          return {
            ok: false,
            status: 401,
            json: async () => ({ success: false, error: { code: 'REFRESH_TOKEN_REUSED' } })
          } as any;
        }

        return {
          ok: false,
          status: 401,
          json: async () => ({ success: false, error: { code: 'INVALID_SESSION' } })
        } as any;
      });

      const res = await MobileApi.getMe();

      expect(refreshCallCount).toBe(1);
      expect(res.success).toBe(false);
      expect(getAuthToken()).toBeNull();
      expect(getMobileRefreshToken()).toBeNull();
    });

    it('does not retry infinitely if retried request returns 401', async () => {
      let refreshCallCount = 0;
      let requestAttempts = 0;

      setMobileTokens('access', 'refresh');

      globalThis.fetch = jest.fn(async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes('/auth/refresh')) {
          refreshCallCount++;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: { accessToken: 'new-acc', refreshToken: 'new-ref' }
            })
          } as any;
        }

        requestAttempts++;
        return {
          ok: false,
          status: 401,
          json: async () => ({ success: false, error: { code: 'UNAUTHORIZED' } })
        } as any;
      });

      const res = await MobileApi.getMe();

      expect(refreshCallCount).toBe(1);
      expect(requestAttempts).toBe(2);
      expect(res.success).toBe(false);
    });

    it('logout clears mobile auth state immediately', async () => {
      let logoutCalled = false;
      setMobileTokens('acc', 'ref');

      globalThis.fetch = jest.fn(async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes('/auth/logout')) {
          logoutCalled = true;
          return {
            ok: true,
            status: 200,
            json: async () => ({ success: true, data: { message: 'Logged out' } })
          } as any;
        }
        throw new Error('Unexpected call');
      });

      const res = await MobileApi.logout();

      expect(logoutCalled).toBe(true);
      expect(res.success).toBe(true);
      expect(getAuthToken()).toBeNull();
      expect(getMobileRefreshToken()).toBeNull();
    });
  });
});
