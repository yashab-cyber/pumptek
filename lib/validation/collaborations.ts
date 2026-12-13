import { z } from 'zod';
import { uuidSchema } from './common';

export const participantRoleSchema = z.enum([
  'DEVELOPER',
  'CREATOR',
  'CONTRIBUTOR',
]);

export const agreementTermsSchema = z.object({
  proposalDescription: z.string().trim().min(20).max(5000),
  partnershipObjective: z.string().trim().min(10).max(2000),
  proposedResponsibilities: z.string().trim().min(10).max(4000),
  launchStrategy: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  expectedContributions: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  proposedTokenAllocation: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  revenueSharingTerms: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  developmentResponsibilities: z
    .string()
    .trim()
    .max(3000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  communityResponsibilities: z
    .string()
    .trim()
    .max(3000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  timeline: z
    .string()
    .trim()
    .max(1500)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  conditions: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  additionalAgreements: z
    .string()
    .trim()
    .max(3000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const createCollaborationSchema = agreementTermsSchema.extend({
  projectId: uuidSchema,
  recipientId: uuidSchema,
  initiatorRole: participantRoleSchema,
  recipientRole: participantRoleSchema,
  title: z.string().trim().min(3).max(140),
});

export const approveVersionSchema = z.object({
  versionId: uuidSchema,
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const publicationConsentSchema = z.object({
  consent: z.boolean(),
});

export const collaborationTransitionSchema = z.object({
  nextStatus: z.enum([
    'UNDER_REVIEW',
    'ACTIVE',
    'COMPLETED',
    'REJECTED',
    'CANCELLED',
    'DISPUTED',
  ]),
  reason: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const collaborationMilestoneSchema = z.object({
  title: z.string().trim().min(2).max(140),
  description: z
    .string()
    .trim()
    .max(1500)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  ownerUserId: uuidSchema.optional().nullable(),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  status: z.enum(['PLANNED', 'IN_PROGRESS', 'COMPLETED']).default('PLANNED'),
});

export const collaborationUpdateSchema = z.object({
  summary: z.string().trim().min(3).max(2000),
});
