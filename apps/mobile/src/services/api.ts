import { Platform } from 'react-native';
import {
  ApiResponse,
  CategoryDto,
  DiscoveryPostDto,
  InstitutionDto,
  NotificationDto,
  NotificationUnreadCountDto,
  PaginatedResponse,
  RecommendationFeedResponse,
  UserDto
} from '@nxtopp/shared';
import { clearStoredRefreshToken, storeRefreshToken } from './secureStorage';
import { SavedEvents } from './savedEvents';

// Live Cloudflare tunnel forwarding to backend on port 4002
const BASE_URL = 'https://footwear-symptoms-idol-nurses.trycloudflare.com/api/v1';

let authToken: string | null = null;
let refreshToken: string | null = null;
let refreshPromise: Promise<ApiResponse<{ accessToken: string; refreshToken: string; user: UserDto }>> | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

export const setRefreshToken = (token: string | null) => {
  refreshToken = token;
};

export const getRefreshToken = () => refreshToken;

export const setTokens = (nextAuthToken: string | null, nextRefreshToken: string | null = null) => {
  authToken = nextAuthToken;
  refreshToken = nextRefreshToken;
};

export const clearTokens = () => {
  authToken = null;
  refreshToken = null;
};

export const refreshSession = async (): Promise<ApiResponse<{ accessToken: string; refreshToken: string; user: UserDto }>> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  if (!refreshToken) {
    clearTokens();
    return {
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'No refresh token available'
      }
    };
  }

  refreshPromise = (async () => {
    try {
      const res = await request<ApiResponse<{ accessToken: string; refreshToken: string; user: UserDto }>>(
        '/auth/refresh',
        {
          method: 'POST',
          body: JSON.stringify({ refreshToken })
        },
        true // retried = true so /auth/refresh cannot trigger recursive refresh
      );

      if (res.success && res.data) {
        setTokens(res.data.accessToken, res.data.refreshToken);
        await storeRefreshToken(res.data.refreshToken);
      } else {
        clearTokens();
        await clearStoredRefreshToken().catch(() => undefined);
      }

      return res;
    } catch (error: any) {
      clearTokens();
      await clearStoredRefreshToken().catch(() => undefined);
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error.message || 'Unable to refresh session'
        }
      };
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

async function request<T>(endpoint: string, options: RequestInit = {}, retried = false): Promise<T> {
  const token = authToken;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
    ...(options.headers as Record<string, string>)
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    const data = await res.json();

    if (res.status === 401 && !retried && !endpoint.startsWith('/auth/')) {
      // Stale token check: if another concurrent request already refreshed the token
      // while this was in flight, retry immediately with the updated token.
      if (token && authToken && token !== authToken) {
        return request<T>(endpoint, options, true);
      }

      if (refreshToken) {
        const refreshed = await refreshSession();
        if (refreshed.success && refreshed.data) {
          return request<T>(endpoint, options, true);
        }
      } else {
        clearTokens();
      }
    }

    return data as T;
  } catch (error: any) {
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: error.message || 'Network request failed'
      }
    } as T;
  }
}

export const MobileApi = {
  login: async (credentials: any) => {
    const res = await request<ApiResponse<{ accessToken: string; refreshToken: string; user: UserDto }>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
    if (res.success && res.data) {
      setTokens(res.data.accessToken, res.data.refreshToken);
    }
    return res;
  },

  register: async (credentials: { name: string; email: string; password: string; confirmPassword?: string }) => {
    const res = await request<ApiResponse<{ challengeId?: string; expiresAt?: string; verificationRequired?: boolean; accessToken?: string; refreshToken?: string; user?: UserDto }>>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(credentials)
    });
    return res;
  },

  verifyEmail: async (payload: { challengeId: string; code: string }) => {
    const res = await request<ApiResponse<{ accessToken: string; refreshToken: string; user: UserDto }>>('/auth/verify-email', { method: 'POST', body: JSON.stringify(payload) });
    if (res.success && res.data) setTokens(res.data.accessToken, res.data.refreshToken);
    return res;
  },

  resendVerification: (challengeId: string) => request<ApiResponse<{ challengeId?: string; expiresAt?: string }>>('/auth/resend-verification', { method: 'POST', body: JSON.stringify({ challengeId }) }),
  forgotPassword: (email: string) => request<ApiResponse<{ challengeId?: string; expiresAt?: string }>>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (payload: { challengeId: string; code: string; password: string; confirmPassword: string }) => request<ApiResponse<{ message: string }>>('/auth/reset-password', { method: 'POST', body: JSON.stringify(payload) }),
  startOAuthLink: (provider: 'google' | 'orcid') => request<ApiResponse<{ authorizationUrl: string }>>(`/auth/oauth/${provider}/link/start`),
  startOAuthLogin: (provider: 'google' | 'orcid') => request<ApiResponse<{ authorizationUrl: string }>>(`/auth/oauth/${provider}/start`),
  googleIdToken: (idToken: string) => request<ApiResponse<{ accessToken: string; refreshToken: string; user: UserDto }>>('/auth/google/token', { method: 'POST', body: JSON.stringify({ idToken }) }),
  googleLink: (idToken: string) => request<ApiResponse<{ linked: boolean }>>('/auth/google/link', { method: 'POST', body: JSON.stringify({ idToken }) }),
  getLinkedIdentities: () => request<ApiResponse<Array<{ provider: string; email?: string | null; createdAt: string }>>>('/auth/identities'),
  unlinkIdentity: (provider: string) => request<ApiResponse<{ unlinked: boolean }>>(`/auth/identities/${provider}`, { method: 'DELETE' }),

  refreshSession: () => refreshSession(),

  logout: async () => {
    const tokenToRevoke = refreshToken;
    clearTokens();
    if (tokenToRevoke) {
      return request<ApiResponse<{ message: string }>>('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: tokenToRevoke })
      }, true);
    }
    return { success: true, data: { message: 'Logged out successfully' } };
  },

  getMe: () => request<ApiResponse<UserDto>>('/me'),

  getPosts: (params: {
    page?: number;
    limit?: number;
    search?: string;
    type?: string;
    categoryId?: string;
    mode?: string;
    location?: string;
    verifiedOnly?: boolean;
    closingSoon?: boolean;
    sortBy?: string;
    sortOrder?: string;
  } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.append('page', params.page.toString());
    if (params.limit) query.append('limit', params.limit.toString());
    if (params.search) query.append('search', params.search);
    if (params.type) query.append('type', params.type);
    if (params.categoryId) query.append('categoryId', params.categoryId);
    if (params.mode) query.append('mode', params.mode);
    if (params.location) query.append('location', params.location);
    if (params.verifiedOnly !== undefined) query.append('verifiedOnly', params.verifiedOnly.toString());
    if (params.closingSoon) query.append('closingSoon', 'true');
    if (params.sortBy) query.append('sortBy', params.sortBy);
    if (params.sortOrder) query.append('sortOrder', params.sortOrder);
    return request<PaginatedResponse<DiscoveryPostDto>>(`/posts?${query.toString()}`);
  },

  getRecommendations: (params: { page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.append('page', params.page.toString());
    if (params.limit) query.append('limit', params.limit.toString());
    return request<RecommendationFeedResponse>(`/posts/recommendations?${query.toString()}`);
  },

  getPostById: (id: string) => request<ApiResponse<DiscoveryPostDto>>(`/posts/${id}`),

  submitPost: (payload: any) =>
    request<ApiResponse<DiscoveryPostDto> & { duplicateWarning?: any }>('/posts', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updatePost: (id: string, payload: any) =>
    request<ApiResponse<DiscoveryPostDto>>(`/posts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  savePost: async (id: string) => {
    const res = await request<ApiResponse<{ saved: boolean }>>(`/posts/${id}/save`, {
      method: 'POST'
    });
    if (res.success) {
      SavedEvents.emit(id, true);
    }
    return res;
  },

  unsavePost: async (id: string) => {
    const res = await request<ApiResponse<{ saved: boolean }>>(`/posts/${id}/save`, {
      method: 'DELETE'
    });
    if (res.success) {
      SavedEvents.emit(id, false);
    }
    return res;
  },

  getSavedPosts: () => request<ApiResponse<Array<{ post: DiscoveryPostDto }>>>('/me/saved'),

  getMySubmissions: () => request<ApiResponse<DiscoveryPostDto[]>>('/me/submissions'),

  suggestUpdate: (id: string, payload: any) =>
    request<ApiResponse<any>>(`/posts/${id}/update-suggestion`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  reportPost: (id: string, payload: any) =>
    request<ApiResponse<any>>(`/posts/${id}/report`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getCategories: () => request<ApiResponse<CategoryDto[]>>('/categories'),

  getInstitutions: () => request<ApiResponse<InstitutionDto[]>>('/institutions'),

  updateProfile: (payload: any) =>
    request<ApiResponse<UserDto>>('/me', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  // --- Notifications API ---
  getNotifications: (params: { page?: number; limit?: number; unreadOnly?: boolean } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.append('page', params.page.toString());
    if (params.limit) query.append('limit', params.limit.toString());
    if (params.unreadOnly !== undefined) query.append('unreadOnly', params.unreadOnly.toString());
    const queryString = query.toString();
    return request<ApiResponse<NotificationDto[]> & { meta?: { page: number; limit: number; total: number; totalPages: number; unreadCount: number } }>(
      `/notifications${queryString ? '?' + queryString : ''}`
    );
  },

  getUnreadCount: () =>
    request<ApiResponse<NotificationUnreadCountDto>>('/notifications/unread-count'),

  markNotificationRead: (id: string) =>
    request<ApiResponse<{ message: string; unreadCount: number }>>(`/notifications/${id}/read`, {
      method: 'PATCH'
    }),

  markAllNotificationsRead: () =>
    request<ApiResponse<{ message: string; unreadCount: number }>>('/notifications/mark-all-read', {
      method: 'POST'
    }),

  deleteNotification: (id: string) =>
    request<ApiResponse<{ message: string; unreadCount: number }>>(`/notifications/${id}`, {
      method: 'DELETE'
    })
};
