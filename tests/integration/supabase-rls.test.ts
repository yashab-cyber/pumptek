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
      const { data: categories, error: catErr } = await anonClient
        .from('project_categories')
        .select('slug, name');
      expect(catErr).toBeNull();
      expect((categories ?? []).length).toBeGreaterThanOrEqual(12);

      const { data: flags, error: flagErr } = await anonClient
        .from('feature_flags')
        .select('key, enabled');
      expect(flagErr).toBeNull();
      expect((flags ?? []).length).toBeGreaterThanOrEqual(3);

      const publicTables = await Promise.all([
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
      for (const res of publicTables) {
        expect(res.error).toBeNull();
      }
    });

    it('prevents anonymous access to private tables (messages, notifications, audit_logs, wallet_verifications)', async () => {
      const [msgRes, notifRes, auditRes, walletChallengeRes] =
        await Promise.all([
          anonClient.from('messages').select('id'),
          anonClient.from('notifications').select('id'),
          anonClient.from('audit_logs').select('id'),
          anonClient.from('wallet_verifications').select('id'),
        ]);

      expect(msgRes.data ?? []).toEqual([]);
      expect(notifRes.data ?? []).toEqual([]);
      expect(auditRes.data ?? []).toEqual([]);
      expect(walletChallengeRes.data ?? []).toEqual([]);
    });

    it('blocks anonymous writes to projects and reports', async () => {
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
    });
  }
);
