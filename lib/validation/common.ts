import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { isValidSolanaAddress } from '@/lib/security/solana';

/**
 * Validates HTTP(S) URLs strictly, rejecting javascript:, data:, vbscript:, and file: URIs.
 */
export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidPumpFunUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'pump.fun' ||
      parsed.hostname === 'www.pump.fun' ||
      parsed.hostname.endsWith('.pump.fun')
    );
  } catch {
    return false;
  }
}

export const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(500, 'URL must be 500 characters or fewer')
  .optional()
  .nullable()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || isSafeHttpUrl(value), {
    message: 'Must be a valid http:// or https:// URL',
  });

export const requiredSafeUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL is required')
  .max(500)
  .refine(isSafeHttpUrl, {
    message: 'Must be a valid http:// or https:// URL',
  });

export const optionalPumpFunUrlSchema = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || isValidPumpFunUrl(value), {
    message: 'Must be an https://pump.fun/... URL',
  });

export const solanaAddressSchema = z
  .string()
  .trim()
  .refine(isValidSolanaAddress, {
    message: 'Invalid Solana Base58 public key address',
  });

export const optionalSolanaAddressSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || isValidSolanaAddress(value), {
    message: 'Invalid Solana Base58 public key address',
  });

export const uuidSchema = z.string().uuid('Invalid identifier format');

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(18),
});

export function createProjectSlug(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
  const suffix = randomBytes(3).toString('hex');
  return `${base || 'project'}-${suffix}`;
}
