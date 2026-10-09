import {
  ApiResponse,
  AuthResponse,
  DiscoveryPostDto,
  UserDto,
  DuplicateCheckResult,
  UpdateSuggestionDto,
  ReportDto,
  NotificationDto,
  AuditLogDto
} from '@nxtopp/shared';

const apiOrigin =
  process.env.NXTOPP_API_ORIGIN ||
  (process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:4000');
const isBrowser = typeof globalThis !== 'undefined' && typeof (globalThis as any).window !== 'undefined';
const API_BASE =
  isBrowser
    ? '/api/v1'
    : `${apiOrigin?.replace(/\/$/, '') || ''}/api/v1`;

let accessToken: string | null = null;
let refreshPromise: Promise<ApiResponse<AuthResponse>> | null = null;

export class ApiClient {
  public static getAccessToken(): string | null {
    return accessToken;
  }

  public static setTokens(nextAccessToken: string, _refreshToken?: string) {
    accessToken = nextAccessToken;
  }

  public static clearTokens() {
    accessToken = null;
    if (typeof (globalThis as any).localStorage !== 'undefined') {
      (globalThis as any).localStorage.removeItem('nxtopp_cached_user');
    }
  }

  public static async request<T = any>(
    path: string,
    options: RequestInit = {},
    retried = false
  ): Promise<ApiResponse<T>> {
    const token = this.getAccessToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-NxtOpp-Client': 'web',
      ...(options.headers as Record<string, string>)
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
        credentials: 'same-origin'
      });

      const data = await response.json();

      if (response.status === 401 && !retried && !path.startsWith('/auth/')) {
        // Stale token check: if another concurrent request already refreshed the token
        // while this request was in flight, retry immediately with the updated token.
        const currentToken = this.getAccessToken();
        if (token && currentToken && token !== currentToken) {
          return this.request(path, options, true);
        }

        const refreshed = await this.refreshSession();
        if (refreshed.success && refreshed.data) {
          return this.request(path, options, true);
        }
      }

      if (!response.ok && !data.error) {
        return {
          success: false,
          error: {
            code: `HTTP_${response.status}`,
            message: response.statusText || 'An unexpected error occurred'
          }
        };
      }

      return data;
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error.message || 'Unable to connect to the server'
        }
      };
    }
  }

  // --- Auth API ---
  static async register(payload: any): Promise<ApiResponse<AuthResponse>> {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async login(payload: any): Promise<ApiResponse<AuthResponse>> {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async refreshSession(): Promise<ApiResponse<AuthResponse>> {
    // Single-flight: if a refresh is already in-flight, return the shared promise
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      try {
        const response = await this.request<AuthResponse>(
          '/auth/refresh',
          {
            method: 'POST',
            body: JSON.stringify({})
          },
          true // Mark as retried so /auth/refresh cannot trigger recursive refresh
        );

        if (response.success && response.data) {
          this.setTokens(response.data.accessToken);
        } else {
          // Refresh failed (invalid/expired/revoked session) -> clear client auth state
          this.clearTokens();
        }

        return response;
      } catch (error: any) {
        this.clearTokens();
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
  }

  static async logout(): Promise<ApiResponse<{ message: string }>> {
    this.clearTokens();
    return this.request<{ message: string }>(
      '/auth/logout',
      { method: 'POST', body: JSON.stringify({}) },
      true
    );
  }

  static async logoutAll(): Promise<ApiResponse<{ message: string }>> {
    const token = this.getAccessToken();
    this.clearTokens();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return this.request<{ message: string }>(
      '/auth/logout-all',
      { method: 'POST', headers },
      true
    );
  }

  // --- Users & Profile API ---
  static async getMe(): Promise<ApiResponse<UserDto>> {
    return this.request('/me');
  }

  static async updateMe(payload: any): Promise<ApiResponse<UserDto>> {
    return this.request('/me', {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async getSaved(): Promise<ApiResponse<{ savedAt: string; post: DiscoveryPostDto }[]>> {
    return this.request('/me/saved');
  }

  static getSavedPosts = () => ApiClient.getSaved();

  static async getMySubmissions(): Promise<ApiResponse<DiscoveryPostDto[]>> {
    return this.request('/me/submissions');
  }

  static async applyAmbassador(reason: string): Promise<ApiResponse<any>> {
    return this.request('/me/apply-ambassador', {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  }

  // --- Discovery Posts API ---
  static async getPosts(params: Record<string, any> = {}): Promise<ApiResponse<DiscoveryPostDto[]>> {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, String(v));
      }
    });
    const queryString = query.toString();
    return this.request(`/posts${queryString ? '?' + queryString : ''}`);
  }

  static async getPostById(id: string): Promise<ApiResponse<DiscoveryPostDto>> {
    return this.request(`/posts/${id}`);
  }

  static async checkDuplicate(payload: any): Promise<ApiResponse<DuplicateCheckResult>> {
    return this.request('/posts/check-duplicate', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async submitPost(payload: any): Promise<ApiResponse<DiscoveryPostDto>> {
    return this.request('/posts', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async updatePost(id: string, payload: any): Promise<ApiResponse<DiscoveryPostDto>> {
    return this.request(`/posts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async savePost(id: string): Promise<ApiResponse<any>> {
    return this.request(`/posts/${id}/save`, { method: 'POST' });
  }

  static async unsavePost(id: string): Promise<ApiResponse<any>> {
    return this.request(`/posts/${id}/save`, { method: 'DELETE' });
  }

  static async reportPost(id: string, payload: any): Promise<ApiResponse<ReportDto>> {
    return this.request(`/posts/${id}/report`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async suggestUpdate(id: string, payload: any): Promise<ApiResponse<UpdateSuggestionDto>> {
    return this.request(`/posts/${id}/update-suggestion`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // --- Ambassador API ---
  static async getAmbassadorQueue(): Promise<ApiResponse<any[]>> {
    return this.request('/ambassador/review-queue');
  }

  static async getAmbassadorSubmission(id: string): Promise<ApiResponse<any>> {
    return this.request(`/ambassador/submissions/${id}`);
  }

  static async approveSubmission(id: string, payload: any): Promise<ApiResponse<any>> {
    return this.request(`/ambassador/reviews/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async rejectSubmission(id: string, payload: any): Promise<ApiResponse<any>> {
    return this.request(`/ambassador/reviews/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async requestChanges(id: string, payload: any): Promise<ApiResponse<any>> {
    return this.request(`/ambassador/reviews/${id}/request-changes`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async getAmbassadorUpdates(): Promise<ApiResponse<UpdateSuggestionDto[]>> {
    return this.request('/ambassador/update-requests');
  }

  static async reviewAmbassadorUpdate(id: string, payload: any): Promise<ApiResponse<any>> {
    return this.request(`/ambassador/update-requests/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async getAmbassadorReports(): Promise<ApiResponse<ReportDto[]>> {
    return this.request('/ambassador/reports');
  }

  static async getAmbassadorMyReviews(): Promise<ApiResponse<any>> {
    return this.request('/ambassador/my-reviews');
  }

  // --- Admin API ---
  static async getAdminStats(): Promise<ApiResponse<any>> {
    return this.request('/admin/dashboard-stats');
  }

  static async getAdminUsers(params: Record<string, any> = {}): Promise<ApiResponse<any[]>> {
    const query = new URLSearchParams(params).toString();
    return this.request(`/admin/users${query ? '?' + query : ''}`);
  }

  static async updateAdminUserStatus(id: string, status: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }

  static async updateAdminUserRole(id: string, role: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role })
    });
  }

  static async getAdminAmbassadors(): Promise<ApiResponse<any[]>> {
    return this.request('/admin/ambassadors');
  }

  static async approveAmbassadorAdmin(id: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/ambassadors/${id}/approve`, { method: 'POST' });
  }

  static async revokeAmbassadorAdmin(id: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/ambassadors/${id}/revoke`, { method: 'POST' });
  }

  static async overrideAdminPostStatus(id: string, payload: any): Promise<ApiResponse<any>> {
    return this.request(`/admin/posts/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async getAdminAuditLogs(params: Record<string, any> = {}): Promise<ApiResponse<AuditLogDto[]>> {
    const query = new URLSearchParams(params).toString();
    return this.request(`/admin/audit-logs${query ? '?' + query : ''}`);
  }

  static async resolveAdminReport(id: string, payload: any): Promise<ApiResponse<any>> {
    return this.request(`/admin/reports/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // --- Notifications API ---
  static async getNotifications(): Promise<ApiResponse<NotificationDto[]>> {
    return this.request('/notifications');
  }

  static async markNotificationRead(id: string): Promise<ApiResponse<any>> {
    return this.request(`/notifications/${id}/read`, { method: 'PATCH' });
  }

  static async markAllNotificationsRead(): Promise<ApiResponse<any>> {
    return this.request('/notifications/mark-all-read', { method: 'POST' });
  }

  // --- Categories & Institutions API ---
  static async getCategories(): Promise<ApiResponse<any[]>> {
    return this.request('/categories');
  }

  static async getInstitutions(): Promise<ApiResponse<any[]>> {
    return this.request('/institutions');
  }

  // --- Aliases for compatibility ---
  static getAdminPosts = (params: any = {}) => ApiClient.request(`/admin/posts?${new URLSearchParams(params).toString()}`);
  static getAuditLogs = (params: any = {}) => ApiClient.getAdminAuditLogs(params);
  static updateUserStatus = (id: string, status: string) => ApiClient.updateAdminUserStatus(id, status);
  static approveAmbassador = (id: string) => ApiClient.approveAmbassadorAdmin(id);
  static overridePostStatus = (id: string, status: string, reason?: string) =>
    ApiClient.overrideAdminPostStatus(id, { status, reason });
  static getAmbassadorReviewQueue = () => ApiClient.request('/ambassador/review-queue');
  static getAmbassadorUpdateRequests = () => ApiClient.getAmbassadorUpdates();
  static getMyReviews = () => ApiClient.getAmbassadorMyReviews();
  static reviewUpdateSuggestion = (id: string, payload: any) => ApiClient.reviewAmbassadorUpdate(id, payload);
}

