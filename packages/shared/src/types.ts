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
  AuditAction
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
