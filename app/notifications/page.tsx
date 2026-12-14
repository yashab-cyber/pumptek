import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { NotificationsList } from '@/components/notifications/notifications-list';

export const metadata: Metadata = {
  title: 'Notifications',
};

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/notifications');
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', actor.authUser.id)
    .order('created_at', { ascending: false })
    .limit(60);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
          Inbox
        </p>
        <h1 className="mt-1 text-3xl font-bold text-foreground">
          Notifications
        </h1>
      </div>

      <NotificationsList
        userId={actor.authUser.id}
        initialItems={data ?? []}
      />
    </div>
  );
}
