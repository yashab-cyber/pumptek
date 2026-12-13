import { z } from 'zod';
import {
  optionalPumpFunUrlSchema,
  optionalSolanaAddressSchema,
  solanaAddressSchema,
  uuidSchema,
} from './common';

export const walletChallengeSchema = z.object({
  address: solanaAddressSchema,
});

export const walletVerifySchema = z.object({
  address: solanaAddressSchema,
  nonce: z.string().trim().min(16).max(128),
  signature: z.string().trim().min(40).max(256),
  label: z
    .string()
    .trim()
    .max(40)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  isPublic: z.boolean().default(false),
});

export const walletPatchSchema = z.object({
  walletId: uuidSchema,
  isPublic: z.boolean().optional(),
  isPrimary: z.boolean().optional(),
  label: z
    .string()
    .trim()
    .max(40)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const launchStatusSchema = z.enum([
  'PLANNING',
  'PREPARING',
  'APPROVED_BY_COLLABORATORS',
  'LAUNCHED',
  'GRADUATED',
  'CANCELLED',
]);

export const createLaunchSchema = z.object({
  projectId: uuidSchema,
  collaborationId: uuidSchema.optional().nullable(),
  tokenName: z.string().trim().min(1).max(60),
  tokenSymbol: z
    .string()
    .trim()
    .min(1)
    .max(16)
    .transform((s) => s.replace(/^\$/, '').toUpperCase()),
  mintAddress: optionalSolanaAddressSchema,
  network: z.enum(['solana-mainnet', 'solana-devnet']).default('solana-mainnet'),
  pumpFunUrl: optionalPumpFunUrlSchema,
  creatorWallet: optionalSolanaAddressSchema,
  launchDate: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  launchStatus: launchStatusSchema.default('PLANNING'),
  isPublic: z.boolean().default(false),
  descriptionNote: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const patchLaunchSchema = createLaunchSchema
  .omit({ projectId: true, collaborationId: true })
  .partial();
