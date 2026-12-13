import { z } from 'zod';
import { paginationSchema, uuidSchema } from './common';

export const discussionCategorySchema = z.enum([
  'GENERAL',
  'PROJECT',
  'DEVELOPER',
  'PUMP_FUN',
  'ANNOUNCEMENT',
  'QUESTION',
  'POLL',
]);

export const createDiscussionSchema = z.object({
  category: discussionCategorySchema.default('GENERAL'),
  title: z.string().trim().min(4).max(180),
  body: z.string().trim().min(10).max(15000),
  projectId: uuidSchema.optional().nullable(),
  launchId: uuidSchema.optional().nullable(),
  pollOptions: z
    .array(z.string().trim().min(1).max(100))
    .min(2)
    .max(6)
    .optional()
    .nullable(),
});

export const discussionQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  category: discussionCategorySchema.optional(),
});

export const createCommentSchema = z.object({
  targetType: z.enum(['project', 'discussion', 'launch']),
  targetId: uuidSchema,
  parentId: uuidSchema.optional().nullable(),
  body: z.string().trim().min(1).max(4000),
});

export const reactionSchema = z.object({
  targetType: z.enum(['PROJECT', 'DISCUSSION', 'COMMENT']),
  targetId: uuidSchema,
  emoji: z.enum(['THUMBS_UP', 'ROCKET', 'FIRE', 'HEART', 'EYES']),
});

export const reportSchema = z.object({
  targetType: z.enum([
    'PROJECT',
    'USER',
    'DISCUSSION',
    'COMMENT',
    'COLLABORATION',
    'LAUNCH',
    'MESSAGE',
  ]),
  targetId: uuidSchema,
  reason: z.string().trim().min(4).max(200),
  details: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});
