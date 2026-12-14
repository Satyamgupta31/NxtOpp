import {
  ApiResponse,
  AuthResponse,
  DiscoveryPostDto,
  UserDto,
  DuplicateCheckResult,
  UpdateSuggestionDto,
  ReportDto,
  ReportSummaryDto,
  AdminReportDetailDto,
  NotificationDto,
  AuditLogDto,
  PaginatedResponse,
  RecommendationFeedResponse,
  RecommendedOpportunityDto,
  RoleDto,
  EffectivePermissionsDto,
  StaffInvitationDto,
  StaffMemberDto,
  CreateRoleInput,
  UpdateRoleInput,
  InviteStaffInput,
  AssignStaffRolesInput,
  GrantUserPermissionInput,
  AcceptInvitationInput,
  PermissionDefinition,
  OpportunitySummaryDto,
  CreateAdminPostInput,
  UpdateAdminPostInput,
  OverridePostStatusInput,
  QueryAdminPostsInput,
  PreviewAnnouncementInput,
  SendAnnouncementInput,
  AnnouncementPreviewDto,
  AnnouncementDeliveryResultDto,
  AnnouncementHistoryItemDto,
  UserSummaryDto,
  AdminUserDetailDto,
  UserDependencyCheckDto,
  CreateAdminUserInput,
  AdminUpdateUserProfileInput,
  DeleteUserInput
} from '@nxtopp/shared';

type AdminPaginatedResponse<T> = Omit<PaginatedResponse<T>, 'meta'> & {
  meta?: { page?: number; limit?: number; total?: number; totalPages?: number };
};

export interface AdminUserDto extends UserDto {
  institution?: string | null;
  degree?: string | null;
  isSuperAdmin?: boolean;
  emailVerifiedAt?: string | null;
  roles?: { id: string; name: string; displayName: string }[];
  counts: { submissions: number; verifications: number; savedPosts: number; reports?: number };
}

export type AdminPostDto = DiscoveryPostDto & {
  submittedBy?: Pick<UserDto, 'id' | 'name' | 'email'>;
  verification?: unknown;
};

export type AdminReportDto = ReportDto;
export type { ReportSummaryDto, AdminReportDetailDto };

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

      const data: any = await response.json();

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

  static async getRecommendations(params: { page?: number; limit?: number } = {}): Promise<
    ApiResponse<RecommendedOpportunityDto[]> & { meta?: RecommendationFeedResponse['meta'] }
  > {
    const query = new URLSearchParams();
    if (params.page) query.append('page', String(params.page));
    if (params.limit) query.append('limit', String(params.limit));
    return this.request<RecommendedOpportunityDto[]>(
      `/posts/recommendations${query.toString() ? `?${query.toString()}` : ''}`
    ) as Promise<ApiResponse<RecommendedOpportunityDto[]> & { meta?: RecommendationFeedResponse['meta'] }>;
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

  static async getAdminUsersSummary(): Promise<ApiResponse<UserSummaryDto>> {
    return this.request('/admin/users/summary');
  }

  static async getAdminUsers(params: Record<string, any> = {}): Promise<AdminPaginatedResponse<AdminUserDto>> {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, String(v));
      }
    });
    const queryString = query.toString();
    return this.request(`/admin/users${queryString ? '?' + queryString : ''}`);
  }

  static async getAdminUserById(id: string): Promise<ApiResponse<AdminUserDetailDto>> {
    return this.request(`/admin/users/${id}`);
  }

  static async createAdminUser(payload: CreateAdminUserInput): Promise<ApiResponse<any>> {
    return this.request('/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async updateAdminUserProfile(id: string, payload: AdminUpdateUserProfileInput): Promise<ApiResponse<any>> {
    return this.request(`/admin/users/${id}/profile`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async updateAdminUserStatus(id: string, status: string, reason?: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason })
    });
  }

  static async updateAdminUserRole(id: string, role: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role })
    });
  }

  static async checkAdminUserDependencies(id: string): Promise<ApiResponse<UserDependencyCheckDto>> {
    return this.request(`/admin/users/${id}/dependencies`);
  }

  static async deleteOrDeactivateAdminUser(id: string, payload: DeleteUserInput): Promise<ApiResponse<any>> {
    return this.request(`/admin/users/${id}`, {
      method: 'DELETE',
      body: JSON.stringify(payload)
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

  // --- Admin Opportunities API ---
  static async getAdminPostsSummary(): Promise<ApiResponse<OpportunitySummaryDto>> {
    return this.request('/admin/posts/summary');
  }

  static async getAdminPostById(id: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/posts/${id}`);
  }

  static async createAdminPost(payload: CreateAdminPostInput): Promise<ApiResponse<any>> {
    return this.request('/admin/posts', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async updateAdminPost(id: string, payload: UpdateAdminPostInput): Promise<ApiResponse<any>> {
    return this.request(`/admin/posts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async overrideAdminPostStatus(id: string, payload: any): Promise<ApiResponse<any>> {
    return this.request(`/admin/posts/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async deleteAdminPost(id: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/posts/${id}`, {
      method: 'DELETE'
    });
  }

  static async getAdminAuditLogs(params: Record<string, any> = {}): Promise<AdminPaginatedResponse<AuditLogDto>> {
    const query = new URLSearchParams(params).toString();
    return this.request(`/admin/audit-logs${query ? '?' + query : ''}`);
  }

  static async getAdminReports(params: Record<string, any> = {}): Promise<AdminPaginatedResponse<AdminReportDto>> {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.append(k, String(v));
      }
    });
    const queryString = query.toString();
    return this.request(`/admin/reports${queryString ? '?' + queryString : ''}`);
  }

  static async getAdminReportsSummary(): Promise<ApiResponse<ReportSummaryDto>> {
    return this.request('/admin/reports/summary');
  }

  static async getAdminReportById(id: string): Promise<ApiResponse<AdminReportDetailDto>> {
    return this.request(`/admin/reports/${id}`);
  }

  static async updateAdminReportStatus(
    id: string,
    payload: { status: string; notes?: string; actionTaken?: string; overridePostStatus?: string; expectedStatus?: string }
  ): Promise<ApiResponse<AdminReportDto>> {
    return this.request(`/admin/reports/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async resolveAdminReport(id: string, payload: any): Promise<ApiResponse<any>> {
    return this.request(`/admin/reports/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  // --- Notifications API ---
  static async getUnreadNotificationCount(): Promise<ApiResponse<{ unreadCount: number }>> {
    return this.request('/notifications/unread-count');
  }

  static async getNotifications(params?: {
    page?: number;
    limit?: number;
    unreadOnly?: boolean;
  }): Promise<ApiResponse<NotificationDto[]>> {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.limit) query.append('limit', params.limit.toString());
    if (params?.unreadOnly !== undefined) query.append('unreadOnly', params.unreadOnly.toString());
    const queryString = query.toString();
    return this.request(`/notifications${queryString ? '?' + queryString : ''}`);
  }

  static async markNotificationRead(id: string): Promise<ApiResponse<any>> {
    return this.request(`/notifications/${id}/read`, { method: 'PATCH' });
  }

  static async markAllNotificationsRead(): Promise<ApiResponse<any>> {
    return this.request('/notifications/mark-all-read', { method: 'POST' });
  }

  static async deleteNotification(id: string): Promise<ApiResponse<any>> {
    return this.request(`/notifications/${id}`, { method: 'DELETE' });
  }

  // --- Categories & Institutions API ---
  static async getCategories(): Promise<ApiResponse<any[]>> {
    return this.request('/categories');
  }

  static async getInstitutions(): Promise<ApiResponse<any[]>> {
    return this.request('/institutions');
  }

  // --- RBAC & Staff Management API ---
  static async getMyPermissions(): Promise<ApiResponse<EffectivePermissionsDto>> {
    return this.request('/admin/me/permissions');
  }

  static async getPermissionCatalog(): Promise<ApiResponse<PermissionDefinition[]>> {
    return this.request('/admin/permissions');
  }

  static async getRoles(): Promise<ApiResponse<RoleDto[]>> {
    return this.request('/admin/roles');
  }

  static async getRoleById(id: string): Promise<ApiResponse<RoleDto>> {
    return this.request(`/admin/roles/${id}`);
  }

  static async createRole(data: CreateRoleInput): Promise<ApiResponse<RoleDto>> {
    return this.request('/admin/roles', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  static async updateRole(id: string, data: UpdateRoleInput): Promise<ApiResponse<RoleDto>> {
    return this.request(`/admin/roles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  }

  static async deleteRole(id: string): Promise<ApiResponse<{ id: string; name: string }>> {
    return this.request(`/admin/roles/${id}`, {
      method: 'DELETE'
    });
  }

  static async getStaffMembers(): Promise<ApiResponse<StaffMemberDto[]>> {
    return this.request('/admin/staff');
  }

  static async getStaffMemberById(userId: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/staff/${userId}`);
  }

  static async getStaffInvitations(): Promise<ApiResponse<StaffInvitationDto[]>> {
    return this.request('/admin/staff/invitations');
  }

  static async inviteStaff(data: InviteStaffInput): Promise<ApiResponse<{ invitation: StaffInvitationDto; token?: string; deliveryStatus: string }>> {
    return this.request('/admin/staff/invite', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  static async revokeStaffInvitation(id: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/staff/invitations/${id}/revoke`, {
      method: 'POST'
    });
  }

  static async assignStaffRoles(userId: string, data: AssignStaffRolesInput): Promise<ApiResponse<any>> {
    return this.request(`/admin/staff/${userId}/roles`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  static async grantUserPermission(userId: string, data: GrantUserPermissionInput): Promise<ApiResponse<any>> {
    return this.request(`/admin/staff/${userId}/permissions`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  static async revokeUserPermission(userId: string, permissionId: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/staff/${userId}/permissions/${encodeURIComponent(permissionId)}`, {
      method: 'DELETE'
    });
  }

  // --- Admin Announcements & Email Communication ---
  static async getAdminEmailConfigStatus(): Promise<ApiResponse<{
    configured: boolean;
    deliveryEnabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    from: string | null;
    hasCredentials: boolean;
  }>> {
    return this.request('/admin/announcements/config');
  }

  static async previewAdminAnnouncement(payload: PreviewAnnouncementInput): Promise<ApiResponse<AnnouncementPreviewDto>> {
    return this.request('/admin/announcements/preview', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async sendAdminAnnouncement(payload: SendAnnouncementInput): Promise<ApiResponse<AnnouncementDeliveryResultDto>> {
    return this.request('/admin/announcements/send', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async getAdminAnnouncementsHistory(page = 1, limit = 20): Promise<AdminPaginatedResponse<AnnouncementHistoryItemDto>> {
    return this.request(`/admin/announcements?page=${page}&limit=${limit}`);
  }

  static async getAdminAnnouncementDetails(id: string): Promise<ApiResponse<any>> {
    return this.request(`/admin/announcements/${id}`);
  }

  // --- Public Invitation Verification & Acceptance ---
  static async verifyInvitation(token: string): Promise<ApiResponse<{ valid: boolean; email: string; inviterName: string; roles: any[]; expiresAt: string }>> {
    return this.request(`/auth/invitations/verify?token=${encodeURIComponent(token)}`);
  }

  static async acceptInvitation(data: AcceptInvitationInput): Promise<ApiResponse<AuthResponse>> {
    return this.request('/auth/invitations/accept', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // --- Aliases for compatibility ---
  static async getAdminPosts(params: Record<string, any> = {}): Promise<AdminPaginatedResponse<AdminPostDto>> {
    const query = new URLSearchParams(params).toString();
    return ApiClient.request(`/admin/posts${query ? '?' + query : ''}`);
  }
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

