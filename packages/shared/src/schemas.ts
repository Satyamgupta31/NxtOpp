import { z } from 'zod';
import {
  UserRole,
  UserStatus,
  PostType,
  PostMode,
  PostStatus,
  ReviewAction,
  UpdateSuggestionType,
  ReportReason,
  ReportStatus
} from './enums';

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().email('Invalid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Must contain at least one number'),
  confirmPassword: z.string().optional()
}).refine((value) => !value.confirmPassword || value.password === value.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match'
});

export const loginSchema = z.object({
  email: z.string().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required')
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required').optional()
});

export const verifyOtpSchema = z.object({
  challengeId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/, 'Code must be six digits')
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Invalid email address').toLowerCase()
});

export const resetPasswordSchema = z.object({
  challengeId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/, 'Code must be six digits'),
  password: z.string().min(8).regex(/[A-Z]/).regex(/[0-9]/),
  confirmPassword: z.string()
}).refine((value) => value.password === value.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match'
});

export const googleIdTokenSchema = z.object({
  idToken: z.string().min(1, 'Google identity token is required')
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  institutionId: z.string().uuid().optional().nullable(),
  degree: z.string().max(100).optional().nullable(),
  department: z.string().max(100).optional().nullable(),
  academicYear: z.string().max(20).optional().nullable(),
  location: z.string().max(100).optional().nullable(),
  skills: z.array(z.string()).optional(),
  interests: z.array(z.string()).optional(),
  careerInterests: z.array(z.string()).optional(),
  bio: z.string().max(500).optional().nullable(),
  avatarUrl: z.string().url().optional().nullable()
});

export const applyAmbassadorSchema = z.object({
  institutionId: z.string().uuid('Please select a valid institution'),
  degree: z.string().min(2, 'Degree program is required'),
  department: z.string().min(2, 'Department is required'),
  academicYear: z.string().min(1, 'Academic year is required'),
  statement: z.string().min(20, 'Please provide a brief statement of interest')
});

export const discoveryPostSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(200),
  type: z.nativeEnum(PostType),
  description: z.string().min(20, 'Description must be at least 20 characters').max(5000),
  organizer: z.string().min(2, 'Organizer name is required').max(150),
  sourceUrl: z.string().url('Must be a valid URL (https://...)'),
  sourceType: z.string().optional().nullable(),
  location: z.string().max(150).optional().nullable(),
  mode: z.nativeEnum(PostMode).default(PostMode.ONLINE),
  deadline: z.string().datetime().optional().nullable(),
  eventDate: z.string().datetime().optional().nullable(),
  eligibility: z.string().max(1000).optional().nullable(),
  tags: z.array(z.string()).default([]),
  imageUrl: z.string().url().optional().nullable(),
  categoryId: z.string().uuid().optional().nullable()
});

export const updatePostSchema = discoveryPostSchema.partial();

export const reviewSubmissionSchema = z.object({
  action: z.nativeEnum(ReviewAction),
  comments: z.string().max(1000).optional().nullable(),
  checklist: z
    .object({
      sourceVerified: z.boolean(),
      deadlineAccurate: z.boolean(),
      eligibilityClear: z.boolean(),
      noDuplicateFound: z.boolean(),
      contentLegitimate: z.boolean()
    })
    .optional()
});

export const createUpdateSuggestionSchema = z.object({
  type: z.nativeEnum(UpdateSuggestionType),
  description: z.string().min(5, 'Description must be at least 5 characters').max(1000),
  proposedChanges: z.record(z.any()).optional().nullable()
});

export const reviewUpdateSuggestionSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  applyChanges: z.boolean().default(false),
  updatedFields: z.record(z.any()).optional().nullable()
});

export const createReportSchema = z.object({
  reason: z.nativeEnum(ReportReason),
  description: z.string().min(5, 'Description must be at least 5 characters').max(1000)
});

export const resolveReportSchema = z.object({
  status: z.enum(['RESOLVED', 'DISMISSED']),
  actionTaken: z.string().optional(),
  overridePostStatus: z.nativeEnum(PostStatus).optional()
});

export const updateReportStatusSchema = z.object({
  status: z.nativeEnum(ReportStatus),
  notes: z.string().trim().max(1000).optional(),
  actionTaken: z.string().trim().max(1000).optional(),
  overridePostStatus: z.nativeEnum(PostStatus).optional(),
  expectedStatus: z.nativeEnum(ReportStatus).optional()
}).refine((data) => {
  if (data.status === ReportStatus.RESOLVED || data.status === ReportStatus.DISMISSED) {
    const hasNote = (data.notes && data.notes.trim().length >= 3) || (data.actionTaken && data.actionTaken.trim().length >= 3);
    return Boolean(hasNote);
  }
  return true;
}, {
  message: 'A resolution or dismissal explanation note of at least 3 characters is required',
  path: ['notes']
});

export const queryReportsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().optional(),
  status: z.nativeEnum(ReportStatus).optional(),
  reason: z.nativeEnum(ReportReason).optional(),
  sortBy: z.enum(['createdAt', 'status']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc')
});

export const createCategorySchema = z.object({
  name: z.string().min(2).max(100),
  slug: z.string().min(2).max(100),
  icon: z.string().optional().nullable(),
  description: z.string().max(500).optional().nullable()
});

export const createInstitutionSchema = z.object({
  name: z.string().min(2).max(200),
  domain: z.string().max(100).optional().nullable(),
  location: z.string().max(150).optional().nullable()
});

export const queryPostsSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(50).default(20),
  search: z.string().optional(),
  type: z.nativeEnum(PostType).optional(),
  categoryId: z.string().uuid().optional(),
  mode: z.nativeEnum(PostMode).optional(),
  location: z.string().optional(),
  verifiedOnly: z.coerce.boolean().optional().default(true),
  closingSoon: z.coerce.boolean().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional()
});

export const queryAdminPostsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  status: z.nativeEnum(PostStatus).optional(),
  type: z.nativeEnum(PostType).optional(),
  categoryId: z.string().uuid().optional(),
  mode: z.nativeEnum(PostMode).optional(),
  location: z.string().trim().optional(),
  closingSoon: z.coerce.boolean().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'deadline', 'title', 'status', 'publishedAt']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc')
});

export const createAdminPostSchema = z.object({
  title: z.string().trim().min(5, 'Title must be at least 5 characters').max(200),
  type: z.nativeEnum(PostType),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(10000),
  organizer: z.string().trim().min(2, 'Organizer name is required').max(150),
  sourceUrl: z.string().trim().url('Must be a valid URL (https://...)'),
  sourceType: z.string().trim().optional().nullable(),
  location: z.string().trim().max(150).optional().nullable(),
  mode: z.nativeEnum(PostMode).default(PostMode.ONLINE),
  deadline: z.string().datetime().optional().nullable(),
  eventDate: z.string().datetime().optional().nullable(),
  eligibility: z.string().trim().max(2000).optional().nullable(),
  tags: z.array(z.string().trim()).default([]),
  imageUrl: z.string().trim().url().optional().nullable(),
  categoryId: z.string().uuid().optional().nullable(),
  status: z.nativeEnum(PostStatus).optional().default(PostStatus.DRAFT),
  isFeatured: z.boolean().optional().default(false)
});

export const updateAdminPostSchema = createAdminPostSchema.partial();

export const overridePostStatusSchema = z.object({
  status: z.nativeEnum(PostStatus),
  reason: z.string().trim().max(1000).optional()
});

export const queryRecommendationsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10)
});

export type QueryRecommendationsDto = z.infer<typeof queryRecommendationsSchema>;

// --- RBAC Schemas ---

export const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Role name must be at least 2 characters')
    .max(50, 'Role name cannot exceed 50 characters')
    .regex(/^[A-Z0-9_]+$/, 'Role name must be uppercase alphanumeric with underscores'),
  displayName: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters')
    .max(100, 'Display name cannot exceed 100 characters'),
  description: z.string().trim().max(500).optional(),
  permissions: z.array(z.string().min(1)).min(1, 'At least one permission is required')
});

export const updateRoleSchema = z.object({
  displayName: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
  permissions: z.array(z.string().min(1)).optional()
});

export const inviteStaffSchema = z.object({
  email: z.string().trim().email('A valid email address is required'),
  roleIds: z.array(z.string().min(1)).min(1, 'At least one role must be assigned')
});

export const assignStaffRolesSchema = z.object({
  roleIds: z.array(z.string().min(1))
});

export const grantUserPermissionSchema = z.object({
  permissionId: z.string().trim().min(1, 'Permission ID is required'),
  reason: z.string().trim().max(500).optional()
});

export const acceptInvitationSchema = z.object({
  token: z.string().trim().min(16, 'Invalid invitation token'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters')
});

// --- Announcement & Communication Schemas ---

export const previewAnnouncementSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
  link: z.string().trim().max(500).optional().nullable(),
  targetAudience: z.enum(['ALL', 'STUDENTS', 'AMBASSADORS', 'ADMINS', 'CUSTOM']),
  targetUserIds: z.array(z.string().uuid()).optional()
});

export const sendAnnouncementSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
  link: z.string().trim().max(500).optional().nullable(),
  targetAudience: z.enum(['ALL', 'STUDENTS', 'AMBASSADORS', 'ADMINS', 'CUSTOM']),
  targetUserIds: z.array(z.string().uuid()).optional(),
  sendInApp: z.boolean().optional().default(true),
  sendEmail: z.boolean().optional().default(true),
  idempotencyKey: z.string().trim().max(100).optional()
});

export const queryAnnouncementsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

// --- Admin User Management Schemas ---

export const queryAdminUsersSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  search: z.string().trim().optional(),
  status: z.nativeEnum(UserStatus).optional(),
  role: z.nativeEnum(UserRole).optional(),
  institutionId: z.string().uuid().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'email', 'role', 'status']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc')
});

export const createAdminUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Must contain at least one number'),
  institutionId: z.string().uuid().optional().nullable(),
  degree: z.string().trim().max(100).optional().nullable(),
  department: z.string().trim().max(100).optional().nullable(),
  academicYear: z.string().trim().max(20).optional().nullable(),
  location: z.string().trim().max(100).optional().nullable(),
  bio: z.string().trim().max(500).optional().nullable()
});

export const adminUpdateUserProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100).optional(),
  institutionId: z.string().uuid().optional().nullable(),
  degree: z.string().trim().max(100).optional().nullable(),
  department: z.string().trim().max(100).optional().nullable(),
  academicYear: z.string().trim().max(20).optional().nullable(),
  location: z.string().trim().max(100).optional().nullable(),
  skills: z.array(z.string().trim()).optional(),
  interests: z.array(z.string().trim()).optional(),
  careerInterests: z.array(z.string().trim()).optional(),
  bio: z.string().trim().max(500).optional().nullable(),
  avatarUrl: z.string().trim().url().optional().nullable()
});

export const adminUpdateUserStatusSchema = z.object({
  status: z.nativeEnum(UserStatus),
  reason: z.string().trim().max(500).optional()
});

export const deleteUserSchema = z.object({
  mode: z.enum(['permanent', 'deactivate']).optional().default('permanent'),
  reason: z.string().trim().max(500).optional()
});



