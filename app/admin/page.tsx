import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { AdminConsole } from '@/components/admin/admin-console';
import { ErrorState } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'Admin & Moderation Console',
};

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/admin');
  }

  if (!actor.isModeratorOrAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <ErrorState
          title="403 — Administrator or Moderator access required"
          message="Your account does not hold moderation or administrative privileges."
        />
      </div>
    );
  }

  const supabase = await createClient();

  const [reportsRes, usersRes, projectsRes, disputesRes, annRes, auditRes] =
    await Promise.all([
      supabase
        .from('reports')
        .select(
          '*, reporter:users!reports_reporter_id_fkey(username, display_name)'
        )
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('projects')
        .select('id, name, slug, is_featured, moderation_status, votes_count')
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('collaborations')
        .select('id, title, status, updated_at')
        .eq('status', 'DISPUTED')
        .order('updated_at', { ascending: false }),
      supabase
        .from('platform_announcements')
        .select('*')
        .order('is_active', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(50),
      actor.isAdmin
        ? supabase
            .from('audit_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(50)
        : Promise.resolve({ data: [] }),
    ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigoAccent">
          Governance & Safety
        </p>
        <h1 className="mt-1 text-3xl font-bold text-foreground">
          Admin & Moderation Console
        </h1>
      </div>

      <AdminConsole
        isAdmin={actor.isAdmin}
        reports={
          (reportsRes.data ?? []) as unknown as React.ComponentProps<
            typeof AdminConsole
          >['reports']
        }
        users={usersRes.data ?? []}
        projects={projectsRes.data ?? []}
        disputes={disputesRes.data ?? []}
        announcements={annRes.data ?? []}
        auditLogs={auditRes.data ?? []}
      />
    </div>
  );
}
