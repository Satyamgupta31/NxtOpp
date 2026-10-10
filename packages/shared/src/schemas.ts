import { z } from 'zod';
import {
  UserRole,
  UserStatus,
  PostType,
  PostMode,
  PostStatus,
  ReviewAction,
  UpdateSuggestionType,
  ReportReason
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
  verifiedOnly: z.coerce.boolean().optional().default(true)
});

