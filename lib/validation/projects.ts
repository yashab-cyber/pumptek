import { z } from 'zod';
import { optionalSafeUrlSchema, paginationSchema } from './common';

export const projectDevStatusSchema = z.enum([
  'IDEA',
  'PROTOTYPE',
  'DEVELOPMENT',
  'BETA',
  'LIVE',
  'MAINTENANCE',
  'ARCHIVED',
]);

export const projectVisibilitySchema = z.enum([
  'DRAFT',
  'PUBLIC',
  'UNLISTED',
  'ARCHIVED',
]);

export const collaborationAvailabilitySchema = z.enum([
  'OPEN_TO_PARTNERSHIPS',
  'SEEKING_PUMP_CREATOR',
  'SEEKING_DEVELOPERS',
  'SEEKING_COMMUNITY',
  'NOT_AVAILABLE',
]);

export const projectMutationSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be 2–90 chars').max(90),
  tagline: z
    .string()
    .trim()
    .min(10, 'Tagline must be 10–180 characters')
    .max(180),
  description: z
    .string()
    .trim()
    .min(30, 'Description must be at least 30 characters')
    .max(15000),
  categoryId: z.string().uuid('Please select a valid category'),
  techStack: z.array(z.string().trim().min(1).max(32)).max(15).default([]),
  logoUrl: optionalSafeUrlSchema,
  bannerUrl: optionalSafeUrlSchema,
  githubUrl: optionalSafeUrlSchema,
  demoUrl: optionalSafeUrlSchema,
  docsUrl: optionalSafeUrlSchema,
  websiteUrl: optionalSafeUrlSchema,
  devStatus: projectDevStatusSchema.default('PROTOTYPE'),
  visibility: projectVisibilitySchema.default('PUBLIC'),
  collaborationAvailability: collaborationAvailabilitySchema.default(
    'SEEKING_PUMP_CREATOR'
  ),
  preferredPartnershipType: z
    .string()
    .trim()
    .max(120)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const projectPatchSchema = projectMutationSchema.partial();

export const projectQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  tech: z.string().trim().max(40).optional(),
  devStatus: projectDevStatusSchema.optional(),
  availability: collaborationAvailabilitySchema.optional(),
  sort: z
    .enum(['recent', 'trending', 'votes', 'collaborations'])
    .default('recent'),
});

export const projectMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  targetDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Target date must be YYYY-MM-DD')
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED']).default('PLANNED'),
});

export type ProjectMutationInput = z.infer<typeof projectMutationSchema>;
export type ProjectPatchInput = z.infer<typeof projectPatchSchema>;
export type ProjectQueryInput = z.infer<typeof projectQuerySchema>;
