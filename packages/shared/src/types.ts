import {
  UserRole,
  UserStatus,
  PostType,
  PostMode,
  PostStatus,
  ReviewAction,
  UpdateSuggestionType,
  UpdateSuggestionStatus,
  ReportReason,
  ReportStatus,
  NotificationType,
  AuditAction,
  EligibilityState,
  MatchExplanationCode
} from './enums';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: string;
  updatedAt?: string;
  profile?: ProfileDto | null;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken?: string;
  user: UserDto;
}

export interface ProfileDto {
  id: string;
  userId: string;
  institutionId?: string | null;
  institution?: InstitutionDto | null;
  degree?: string | null;
  department?: string | null;
  academicYear?: string | null;
  location?: string | null;
  skills: string[];
  interests: string[];
  careerInterests: string[];
  bio?: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface InstitutionDto {
  id: string;
  name: string;
  domain?: string | null;
  location?: string | null;
  status: string;
  createdAt?: string;
}

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  icon?: string | null;
  description?: string | null;
  postCount?: number;
}

export interface VerificationChecklist {
  sourceVerified: boolean;
  deadlineAccurate: boolean;
  eligibilityClear: boolean;
  noDuplicateFound: boolean;
  contentLegitimate: boolean;
}

export interface VerificationDto {
  id: string;
  postId: string;
  ambassadorId: string;
  ambassador?: any;
  status: string;
  notes?: string | null;
  checklist?: VerificationChecklist | null;
  verifiedAt: string;
  lastCheckedAt: string;
}

export interface SubmissionReviewDto {
  id: string;
  postId: string;
  reviewerId: string;
  reviewer: UserDto;
  action: ReviewAction;
  comments?: string | null;
  createdAt: string;
}

export interface DiscoveryPostDto {
  id: string;
  title: string;
  type: PostType;
  description: string;
  organizer: string;
  sourceUrl: string;
  sourceType?: string | null;
  location?: string | null;
  mode: PostMode;
  deadline?: string | null;
  eventDate?: string | null;
  eligibility?: string | null;
  tags: string[];
  imageUrl?: string | null;
  categoryId?: string | null;
  category?: CategoryDto | null;
  status: PostStatus;
  submittedById: string;
  submittedBy?: any;
  isFeatured: boolean;
  publishedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  verification?: VerificationDto | null;
  reviews?: SubmissionReviewDto[];
  duplicateWarning?: DuplicateCheckResult;
  _count?: {
    savedBy?: number;
    reports?: number;
    updateSuggestions?: number;
  };
  isSaved?: boolean;
}

export interface DuplicateCandidate {
  id: string;
  title: string;
  organizer: string;
  sourceUrl: string;
  deadline?: string | null;
  status: PostStatus | string;
  similarityScore: number;
  matchReasons: string[];
}

export type DuplicateCheckCandidate = DuplicateCandidate;

export interface DuplicateCheckResult {
  hasDuplicateWarning: boolean;
  highestScore?: number;
  warningMessage?: string;
  candidates: DuplicateCandidate[];
}

export interface UpdateSuggestionDto {
  id: string;
  postId: string;
  post?: DiscoveryPostDto;
  submittedById: string;
  submittedBy?: UserDto;
  type: UpdateSuggestionType;
  description: string;
  proposedChanges?: Record<string, any> | null;
  status: UpdateSuggestionStatus;
  reviewedById?: string | null;
  reviewedBy?: UserDto | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface ReportDto {
  id: string;
  postId: string;
  post?: DiscoveryPostDto;
  reportedById: string;
  reportedBy?: UserDto;
  reason: ReportReason;
  description: string;
  status: ReportStatus;
  resolvedById?: string | null;
  resolvedBy?: UserDto | null;
  resolvedAt?: string | null;
  createdAt: string;
}

export interface ReportSummaryDto {
  total: number;
  pending: number;
  underReview: number;
  resolved: number;
  dismissed: number;
}

export interface UpdateReportStatusInput {
  status: ReportStatus;
  notes?: string;
  actionTaken?: string;
  overridePostStatus?: PostStatus;
  expectedStatus?: ReportStatus;
}

export type AdminReportDto = ReportDto;

export interface AdminReportDetailDto extends ReportDto {
  post?: DiscoveryPostDto;
  reportedBy?: UserDto;
  resolvedBy?: UserDto | null;
  auditTrail?: {
    id: string;
    action: string;
    actor?: { id: string; name: string; email: string; role: string } | null;
    metadata?: Record<string, any> | null;
    createdAt: string;
  }[];
}

export interface SavedPostDto {
  id: string;
  userId: string;
  postId: string;
  post: DiscoveryPostDto;
  createdAt: string;
}

export interface NotificationDto {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationUnreadCountDto {
  unreadCount: number;
}

export interface AuditLogDto {
  id: string;
  actorId?: string | null;
  actor?: UserDto | null;
  action: AuditAction | string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, any> | null;
  createdAt: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  duplicateWarning?: DuplicateCheckResult;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface MatchExplanation {
  code: MatchExplanationCode;
  reason: string;
}

export interface RecommendedOpportunityDto {
  post: DiscoveryPostDto;
  matchScore?: number;
  matchReasons: MatchExplanation[];
  eligibilityState: EligibilityState;
  isPersonalized: boolean;
}

export interface RecommendationFeedResponse {
  success: boolean;
  data: RecommendedOpportunityDto[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
    isPersonalized: boolean;
  };
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

// --- RBAC DTOs ---

export interface RoleDto {
  id: string;
  name: string;
  displayName: string;
  description?: string | null;
  isSystem: boolean;
  isActive: boolean;
  permissions: string[];
  userCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EffectivePermissionsDto {
  userId: string;
  isSuperAdmin: boolean;
  roles: { id: string; name: string; displayName: string; isSystem: boolean }[];
  permissions: string[];
  directPermissions: { permissionId: string; reason?: string | null; grantedAt: string }[];
}

export interface StaffInvitationDto {
  id: string;
  email: string;
  status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
  expiresAt: string;
  acceptedAt?: string | null;
  revokedAt?: string | null;
  invitedBy?: { id: string; name: string; email: string };
  roles: { id: string; name: string; displayName: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface StaffMemberDto {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  isSuperAdmin: boolean;
  roles: { id: string; name: string; displayName: string }[];
  directPermissionsCount: number;
  createdAt: string;
}

export interface CreateRoleInput {
  name: string;
  displayName: string;
  description?: string;
  permissions: string[];
}

export interface UpdateRoleInput {
  displayName?: string;
  description?: string;
  isActive?: boolean;
  permissions?: string[];
}

export interface InviteStaffInput {
  email: string;
  roleIds: string[];
}

export interface AssignStaffRolesInput {
  roleIds: string[];
}

export interface GrantUserPermissionInput {
  permissionId: string;
  reason?: string;
}

export interface AcceptInvitationInput {
  token: string;
  name: string;
  password: string;
}

export interface OpportunitySummaryDto {
  total: number;
  published: number;
  draft: number;
  pendingReview: number;
  changesRequested: number;
  rejected: number;
  archived: number;
  flagged: number;
  expired: number;
}

export interface CreateAdminPostInput {
  title: string;
  type: PostType;
  description: string;
  organizer: string;
  sourceUrl: string;
  sourceType?: string | null;
  location?: string | null;
  mode?: PostMode;
  deadline?: string | null;
  eventDate?: string | null;
  eligibility?: string | null;
  tags?: string[];
  imageUrl?: string | null;
  categoryId?: string | null;
  status?: PostStatus;
  isFeatured?: boolean;
}

export interface UpdateAdminPostInput extends Partial<CreateAdminPostInput> {}

export interface OverridePostStatusInput {
  status: PostStatus;
  reason?: string;
}

export interface QueryAdminPostsInput {
  page?: number;
  limit?: number;
  search?: string;
  status?: PostStatus;
  type?: PostType;
  categoryId?: string;
  mode?: PostMode;
  location?: string;
  closingSoon?: boolean;
  sortBy?: 'createdAt' | 'updatedAt' | 'deadline' | 'title' | 'status' | 'publishedAt';
  sortOrder?: 'asc' | 'desc';
}

export type AnnouncementAudience = 'ALL' | 'STUDENTS' | 'AMBASSADORS' | 'ADMINS' | 'CUSTOM';

export interface PreviewAnnouncementInput {
  title: string;
  message: string;
  link?: string | null;
  targetAudience: AnnouncementAudience;
  targetUserIds?: string[];
}

export interface SendAnnouncementInput {
  title: string;
  message: string;
  link?: string | null;
  targetAudience: AnnouncementAudience;
  targetUserIds?: string[];
  sendInApp?: boolean;
  sendEmail?: boolean;
  idempotencyKey?: string;
}

export interface AnnouncementPreviewDto {
  targetAudience: AnnouncementAudience;
  recipientCount: number;
  sampleRecipients: { id: string; name: string; email: string; role: string }[];
  inAppPreview: {
    title: string;
    message: string;
    link?: string | null;
  };
  emailPreview: {
    subject: string;
    from: string;
    html: string;
    text: string;
  };
  emailDeliveryAvailable: boolean;
}

export interface AnnouncementDeliveryResultDto {
  announcementId: string;
  title: string;
  targetAudience: AnnouncementAudience;
  recipientCount: number;
  inApp: {
    persisted: boolean;
    count: number;
  };
  email: {
    configured: boolean;
    status: 'DELIVERED' | 'PARTIAL' | 'FAILED' | 'DISABLED' | 'SKIPPED';
    deliveredCount: number;
    failedCount: number;
    provider: string;
    message?: string;
    errors?: { recipient: string; error: string }[];
  };
}

export interface AnnouncementHistoryItemDto {
  id: string;
  announcementId: string;
  title: string;
  targetAudience: string;
  sender: { id: string; name: string; email: string } | null;
  createdAt: string;
  inAppCount: number;
  emailStatus: 'DELIVERED' | 'PARTIAL' | 'FAILED' | 'DISABLED' | 'SKIPPED';
  emailDeliveredCount: number;
  emailFailedCount: number;
}

// --- Admin User Management Types ---

export interface UserSummaryDto {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  pendingAmbassadors: number;
  pendingInvitations: number;
  roles: {
    students: number;
    ambassadors: number;
    admins: number;
    superAdmins: number;
  };
}

export interface AdminUserDetailDto {
  id: string;
  name: string;
  email: string;
  emailVerifiedAt: string | null;
  role: UserRole;
  status: UserStatus;
  isSuperAdmin: boolean;
  createdAt: string;
  updatedAt: string;
  profile: ProfileDto | null;
  roles: {
    id: string;
    name: string;
    displayName: string;
    description?: string | null;
    isSystem: boolean;
    assignedAt: string;
    assignedBy?: { id: string; name: string; email: string } | null;
  }[];
  effectivePermissions: {
    isSuperAdmin: boolean;
    permissions: string[];
  };
  directPermissions: {
    permissionId: string;
    reason?: string | null;
    grantedAt: string;
    grantedBy?: { id: string; name: string; email: string } | null;
  }[];
  counts: {
    submissions: number;
    verifications: number;
    reviews: number;
    updateSuggestions: number;
    reviewedUpdates: number;
    reports: number;
    resolvedReports: number;
    savedPosts: number;
  };
  suspensionInfo?: {
    suspendedAt: string;
    suspendedBy?: { id: string; name: string; email: string } | null;
    reason?: string | null;
  } | null;
  recentAuditLogs: {
    id: string;
    action: string;
    actorName?: string | null;
    actorEmail?: string | null;
    createdAt: string;
    metadata?: any;
  }[];
}

export interface UserDependencyCheckDto {
  userId: string;
  canPermanentlyDelete: boolean;
  blockingCount: number;
  dependencies: {
    submissions: number;
    verifications: number;
    reviews: number;
    updateSuggestions: number;
    reviewedUpdates: number;
    reports: number;
    resolvedReports: number;
    sentInvitations: number;
  };
  reason?: string;
}

export interface QueryAdminUsersInput {
  page?: number;
  limit?: number;
  search?: string;
  status?: UserStatus;
  role?: UserRole;
  institutionId?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'name' | 'email' | 'role' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateAdminUserInput {
  name: string;
  email: string;
  password: string;
  institutionId?: string | null;
  degree?: string | null;
  department?: string | null;
  academicYear?: string | null;
  location?: string | null;
  bio?: string | null;
}

export interface AdminUpdateUserProfileInput {
  name?: string;
  institutionId?: string | null;
  degree?: string | null;
  department?: string | null;
  academicYear?: string | null;
  location?: string | null;
  skills?: string[];
  interests?: string[];
  careerInterests?: string[];
  bio?: string | null;
  avatarUrl?: string | null;
}

export interface AdminUpdateUserStatusInput {
  status: UserStatus;
  reason?: string;
}

export interface DeleteUserInput {
  mode?: 'permanent' | 'deactivate';
  reason?: string;
}


