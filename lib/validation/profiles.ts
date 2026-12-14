import { z } from 'zod';
import { optionalSafeUrlSchema, optionalXAccountSchema } from './common';
import { optionalReferralCodeSchema } from './referrals';

export const publicAccountRoleSchema = z.enum([
  'COMMUNITY',
  'DEVELOPER',
  'CREATOR',
]);

export const availabilityStatusSchema = z.enum([
  'OPEN',
  'LIMITED',
  'BUSY',
  'NOT_AVAILABLE',
]);

export const experienceLevelSchema = z.enum([
  'BEGINNER',
  'INTERMEDIATE',
  'SENIOR',
  'PRINCIPAL',
]);

export const profileUpdateSchema = z.object({
  username: z
    .string()
    .trim()
    .regex(
      /^[a-zA-Z0-9_-]{3,32}$/,
      'Username must be 3–32 characters using letters, numbers, _ or -'
    ),
  displayName: z.string().trim().min(2).max(80),
  bio: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  avatarUrl: optionalSafeUrlSchema,
  websiteUrl: optionalSafeUrlSchema,
  xAccount: optionalXAccountSchema,
  primaryRole: publicAccountRoleSchema,
  isDeveloper: z.boolean(),
  isCreator: z.boolean(),
  onboardingCompleted: z.boolean().optional(),
  referralCode: optionalReferralCodeSchema,
  developerProfile: z
    .object({
      headline: z
        .string()
        .trim()
        .max(140)
        .optional()
        .nullable()
        .transform((v) => (v ? v : null)),
      skills: z.array(z.string().trim().min(1).max(32)).max(20).default([]),
      techStack: z.array(z.string().trim().min(1).max(32)).max(20).default([]),
      experienceLevel: experienceLevelSchema.default('INTERMEDIATE'),
      availabilityStatus: availabilityStatusSchema.default('OPEN'),
      preferredCategories: z.array(z.string().trim().max(60)).max(8).default([]),
      portfolioUrl: optionalSafeUrlSchema,
      githubUrl: optionalSafeUrlSchema,
      openToCollaborate: z.boolean().default(true),
    })
    .optional(),
  creatorProfile: z
    .object({
      headline: z
        .string()
        .trim()
        .max(140)
        .optional()
        .nullable()
        .transform((v) => (v ? v : null)),
      launchExperienceSummary: z
        .string()
        .trim()
        .max(1500)
        .optional()
        .nullable()
        .transform((v) => (v ? v : null)),
      availabilityStatus: availabilityStatusSchema.default('OPEN'),
      preferredCategories: z.array(z.string().trim().max(60)).max(8).default([]),
      openToCollaborate: z.boolean().default(true),
      xUrl: optionalXAccountSchema,
      telegramUrl: optionalSafeUrlSchema,
      discordUrl: optionalSafeUrlSchema,
    })
    .optional(),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
