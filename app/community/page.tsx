import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { ExternalLink, MessageSquare, Pin, Search } from 'lucide-react';
import { getCurrentActor } from '@/lib/security/auth';
import { createClient } from '@/lib/supabase/server';
import { formatRelativeDate } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Pagination } from '@/components/ui/pagination';
import { CommunityComposer } from '@/components/community/community-composer';
import {
  PUMPTEK_X_HANDLE,
  PUMPTEK_X_URL,
  XLogoIcon,
} from '@/components/profiles/x-account-link';

export const metadata: Metadata = {
  title: 'Community',
};

export const dynamic = 'force-dynamic';

const CATEGORIES = [
  { value: '', label: 'All Topics' },
  { value: 'GENERAL', label: 'General' },
  { value: 'DEVELOPER', label: 'Developer' },
  { value: 'PUMP_FUN', label: 'Pump.fun' },
  { value: 'PROJECT', label: 'Projects' },
  { value: 'QUESTION', label: 'Questions' },
  { value: 'POLL', label: 'Polls' },
  { value: 'ANNOUNCEMENT', label: 'Announcements' },
];

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; page?: string }>;
}) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page ?? '1') || 1);
  const limit = 18;
  const category = params.category ?? '';
  const q = params.q?.trim() ?? '';

  const { actor } = await getCurrentActor();
  const supabase = await createClient();

  let query = supabase
    .from('discussions')
    .select(
      `
      id, title, body, category, is_pinned, comments_count, created_at,
      author:users!discussions_author_id_fkey(username, display_name, primary_role, is_verified)
    `,
      { count: 'exact' }
    )
    .is('deleted_at', null)
    .eq('moderation_status', 'APPROVED');

  if (category) {
    query = query.eq('category', category);
  }
  if (q) {
    query = query.textSearch('search_vector', q, {
      type: 'websearch',
      config: 'english',
    });
  }

  const from = (page - 1) * limit;
  const to = from + limit - 1;
  const { data, count, error } = await query
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
            Community Hub
          </p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">
            Builder & creator discussions
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Technical architecture threads, launch strategy Q&As, community
            polls, and official ecosystem announcements.
          </p>
          <div className="mt-3">
            <a
              href={PUMPTEK_X_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-panel px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-mint/50 hover:text-mint"
            >
              <XLogoIcon size={12} />
              <span>Follow @{PUMPTEK_X_HANDLE} on X</span>
              <ExternalLink size={11} />
            </a>
          </div>
        </div>

        <CommunityComposer
          isAuthenticated={Boolean(actor)}
          isModeratorOrAdmin={Boolean(actor?.isModeratorOrAdmin)}
        />
      </div>

      <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-line bg-panel p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat.value;
            return (
              <Link
                key={cat.label}
                href={
                  (cat.value
                    ? `/community?category=${cat.value}`
                    : '/community') as Route
                }
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-mint text-ink font-semibold'
                    : 'bg-ink/60 text-muted hover:text-foreground'
                }`}
              >
                {cat.label}
              </Link>
            );
          })}
        </div>

        <form method="GET" action="/community" className="relative sm:w-64">
          {category && <input type="hidden" name="category" value={category} />}
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-3 text-muted"
          />
          <input
            name="q"
            defaultValue={q}
            placeholder="Search discussions..."
            className="w-full rounded-xl border border-line bg-ink/80 py-2 pl-8 pr-3 text-xs text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none"
          />
        </form>
      </div>

      {error ? (
        <div className="mt-8">
          <ErrorState message={error.message} />
        </div>
      ) : (data ?? []).length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={MessageSquare}
            title="No discussions found"
            description="Start the first thread, question, or community poll in this topic."
          />
        </div>
      ) : (
        <>
          <div className="mt-8 space-y-3">
            {(data ?? []).map((item) => {
              const author = item.author as {
                username: string | null;
                display_name: string | null;
                primary_role: string;
              } | null;
              return (
                <Link
                  key={item.id}
                  href={`/community/${item.id}` as Route}
                  className="block rounded-2xl border border-line bg-panel p-5 transition hover:border-mint/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {item.is_pinned && (
                        <Badge tone="mint">
                          <Pin size={11} />
                          Pinned
                        </Badge>
                      )}
                      <Badge tone="indigo">{item.category}</Badge>
                    </div>
                    <span className="text-xs text-muted">
                      {formatRelativeDate(item.created_at)}
                    </span>
                  </div>

                  <h2 className="mt-2.5 text-lg font-semibold text-foreground">
                    {item.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">
                    {item.body}
                  </p>
                  <p className="mt-3 text-xs text-muted">
                    by{' '}
                    <span className="text-slate-300">
                      {author?.display_name ?? author?.username ?? 'Member'}
                    </span>{' '}
                    ({author?.primary_role ?? 'COMMUNITY'}) ·{' '}
                    {item.comments_count} replies
                  </p>
                </Link>
              );
            })}
          </div>

          <Pagination
            page={page}
            limit={limit}
            total={count ?? 0}
            basePath="/community"
            query={{ q: q || undefined, category: category || undefined }}
          />
        </>
      )}
    </div>
  );
}
