import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Database } from '@/types/database';

function loadEnvIfNeeded() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return;
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const match = line.match(/^([A-Z0-9_]+)="?(.*?)"?$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2];
    }
  }
}

loadEnvIfNeeded();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

describe.skipIf(!supabaseUrl || !supabaseKey)(
  'Live Supabase RLS Boundary Integration',
  () => {
    const anonClient = createClient<Database>(supabaseUrl!, supabaseKey!);

    it('allows public reads of seeded project_categories and feature_flags', async () => {
      const [catRes, flagRes, ...publicTables] = await Promise.all([
        anonClient.from('project_categories').select('slug, name'),
        anonClient.from('feature_flags').select('key, enabled'),
        anonClient.from('users').select('id').limit(1),
        anonClient.from('developer_profiles').select('user_id').limit(1),
        anonClient.from('creator_profiles').select('user_id').limit(1),
        anonClient.from('projects').select('id').limit(1),
        anonClient.from('collaborations').select('id').limit(1),
        anonClient.from('token_launches').select('id').limit(1),
        anonClient.from('discussions').select('id').limit(1),
        anonClient.from('reputation_scores').select('user_id').limit(1),
        anonClient.from('wallets').select('id').limit(1),
      ]);
      expect(catRes.error).toBeNull();
      expect((catRes.data ?? []).length).toBeGreaterThanOrEqual(12);
      expect(flagRes.error).toBeNull();
      expect((flagRes.data ?? []).length).toBeGreaterThanOrEqual(3);
      for (const res of publicTables) {
        expect(res.error).toBeNull();
      }
    }, 15_000);

    it('prevents anonymous access to private tables (messages, notifications, audit_logs, wallet_verifications, referrals)', async () => {
      const [msgRes, notifRes, auditRes, walletChallengeRes, referralsRes] =
        await Promise.all([
          anonClient.from('messages').select('id'),
          anonClient.from('notifications').select('id'),
          anonClient.from('audit_logs').select('id'),
          anonClient.from('wallet_verifications').select('id'),
          anonClient.from('referrals').select('id'),
        ]);

      expect(msgRes.data ?? []).toEqual([]);
      expect(notifRes.data ?? []).toEqual([]);
      expect(auditRes.data ?? []).toEqual([]);
      expect(walletChallengeRes.data ?? []).toEqual([]);
      expect(referralsRes.data ?? []).toEqual([]);
    }, 15_000);

    it('blocks anonymous writes to projects, reports, and referrals / claim_referral RPC', async () => {
      const { error: projErr } = await anonClient.from('projects').insert({
        owner_id: '11111111-1111-4111-8111-111111111111',
        category_id: '11111111-1111-4111-8111-111111111111',
        slug: 'unauthenticated-bypass-attempt',
        name: 'Bypass Project',
        tagline: 'Should be rejected by RLS immediately.',
        description:
          'This insert should fail because anon users cannot insert projects.',
      });
      expect(projErr).not.toBeNull();

      const { error: refInsertErr } = await anonClient.from('referrals').insert({
        referrer_id: '11111111-1111-4111-8111-111111111111',
        referred_user_id: '22222222-2222-4222-8222-222222222222',
        referral_code_used: 'pt-bypass',
      });
      expect(refInsertErr).not.toBeNull();

      const { error: refRpcErr } = await anonClient.rpc('claim_referral', {
        p_referral_code: 'pt-bypass',
      });
      expect(refRpcErr).not.toBeNull();
    }, 15_000);
  }
);
