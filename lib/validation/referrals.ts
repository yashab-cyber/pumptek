import { z } from 'zod';

/** Edge-safe pattern for PumpTek referral codes and fallback usernames. */
export const REFERRAL_CODE_RE = /^[a-zA-Z0-9_-]{3,32}$/;

/**
 * Normalizes and validates a referral code or referrer username string.
 * Returns lowercase code or null when absent/invalid.
 */
export function normalizeReferralCode(
  raw: string | null | undefined
): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || !REFERRAL_CODE_RE.test(trimmed)) {
    return null;
  }
  return trimmed.toLowerCase();
}

export const claimReferralSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(
      REFERRAL_CODE_RE,
      'Referral code must be 3–32 characters using letters, numbers, _ or -.'
    ),
});

export const lookupReferralQuerySchema = z.object({
  code: z
    .string()
    .trim()
    .regex(REFERRAL_CODE_RE, 'Invalid referral code format.'),
});

export const optionalReferralCodeSchema = z
  .string()
  .trim()
  .max(32)
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || REFERRAL_CODE_RE.test(v), {
    message: 'Referral code must be 3–32 characters using letters, numbers, _ or -.',
  });
