'use client';

import * as React from 'react';
import Link from 'next/link';
import type { Route } from 'next';
import {
  Search,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  ShieldCheck,
  Handshake,
  KeyRound,
  Trophy,
  Rocket,
  FolderGit2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/states';
import { cn } from '@/lib/utils';

export type ReputationRuleSpec = {
  version: string;
  events: ReadonlyArray<{
    eventType: string;
    points: number;
    xp: number;
    cap: string;
    description: string;
  }>;
  excluded: ReadonlyArray<string>;
};

type TopicCategory =
  | 'All'
  | 'Getting Started'
  | 'Projects'
  | 'Collaborations'
  | 'Wallets & Launches'
  | 'Reputation'
  | 'Safety';

type FaqItem = {
  id: string;
  category: Exclude<TopicCategory, 'All'>;
  question: string;
  answer: string;
  actionHref?: Route;
  actionLabel?: string;
};

const CATEGORIES: TopicCategory[] = [
  'All',
  'Getting Started',
  'Projects',
  'Collaborations',
  'Wallets & Launches',
  'Reputation',
  'Safety',
];

const FAQS: FaqItem[] = [
  {
    id: 'roles',
    category: 'Getting Started',
    question: 'What roles exist on PumpTek and can I be both a Developer and a Creator?',
    answer:
      'Accounts can hold Community, Technology Developer, and/or Pump.fun Creator capabilities. You choose your focus in /onboarding and can enable both Developer and Creator sub-profiles anytime from your Dashboard. Moderator and Admin permissions cannot be self-assigned.',
    actionHref: '/onboarding',
    actionLabel: 'Open onboarding settings',
  },
  {
    id: 'project-categories',
    category: 'Projects',
    question: 'What types of technology projects can be published in the marketplace?',
    answer:
      'PumpTek supports 12 technology categories: Artificial Intelligence, Developer Tools, Android Applications, Web Applications, Cybersecurity, Infrastructure, Open Source, APIs, Automation, Blockchain, Robotics, and Other Technology. You can publish Draft, Unlisted, or Public projects and track roadmap milestones directly on the project page.',
    actionHref: '/projects/new',
    actionLabel: 'Publish a project',
  },
  {
    id: 'github-verify',
    category: 'Projects',
    question: 'How does GitHub repository ownership verification work?',
    answer:
      'When your project links a GitHub repository URL, the verification endpoint checks the GitHub REST API against your linked GitHub username so unverified URLs never receive a verified badge automatically. Persistent verified-badge updates also require server-side SUPABASE_SERVICE_ROLE_KEY configuration in the deployment environment.',
    actionHref: '/projects',
    actionLabel: 'Browse marketplace',
  },
  {
    id: 'media-limits',
    category: 'Projects',
    question: 'What image formats and file sizes are supported for avatars and project banners?',
    answer:
      'Uploads use Supabase Storage buckets (`avatars` up to 2 MB and `project-media` up to 5 MB) with server and RLS checks allowing PNG, JPEG, and WebP images only.',
    actionHref: '/dashboard',
    actionLabel: 'Open dashboard',
  },
  {
    id: 'immutable-agreements',
    category: 'Collaborations',
    question: 'Why does editing collaboration terms create a new agreement version?',
    answer:
      'To protect both builders and creators against silent post-approval changes, every counter-proposal creates a new immutable row in agreement_versions and resets unapproved sign-offs. Collaborations transition to ACCEPTED only when all required participants explicitly approve the latest version.',
    actionHref: '/collaborate',
    actionLabel: 'Learn how agreements work',
  },
  {
    id: 'mutual-public',
    category: 'Collaborations',
    question: 'When does a collaboration become publicly visible on PumpTek?',
    answer:
      'Collaborations stay private to participants by default during negotiation. They become publicly visible only after the agreement is mutually accepted AND every required participant toggles public publication consent on the collaboration workspace.',
    actionHref: '/collaborations',
    actionLabel: 'Open collaborations workspace',
  },
  {
    id: 'legal-disclaimer',
    category: 'Collaborations',
    question: 'Are proposed token allocations or revenue-sharing notes legally binding on-platform?',
    answer:
      'No. All proposed commercial terms are explicitly tagged UNVERIFIED_OFF_PLATFORM. PumpTek records immutable negotiation history and mutual workflow approvals, but does not act as legal counsel, escrow funds, or enforce off-platform agreements.',
    actionHref: '/terms',
    actionLabel: 'Read Terms of Service',
  },
  {
    id: 'wallet-verify',
    category: 'Wallets & Launches',
    question: 'How do I verify a Solana wallet safely without sharing private keys?',
    answer:
      'PumpTek uses a non-custodial single-use challenge workflow: generate a 5-minute nonce challenge from your Dashboard, sign the domain-bound message with your Solana wallet client (`signMessage`), and submit the signature. The server verifies the Ed25519 signature against your public key and consumes the nonce immediately so it cannot be replayed. Note: saving WALLET_SIGNED status requires SUPABASE_SERVICE_ROLE_KEY on the server.',
    actionHref: '/dashboard',
    actionLabel: 'Manage wallets in Dashboard',
  },
  {
    id: 'launch-tiers',
    category: 'Wallets & Launches',
    question: 'What do the Token Launch verification tiers mean?',
    answer:
      'USER_SUBMITTED means an authorized project owner or collaborator submitted the listing. WALLET_SIGNED confirms a verified Solana wallet signature linked to the submitter/creator. ONCHAIN_VERIFIED indicates independent read-only Solana RPC confirmation, and EXTERNAL_INTEGRATION is reserved for verified external metadata feeds. None of these tiers endorse investment value.',
    actionHref: '/launches',
    actionLabel: 'View Launch Directory',
  },
  {
    id: 'reputation-math',
    category: 'Reputation',
    question: 'How are Reputation Points, XP, and Leaderboard rankings earned?',
    answer:
      'XP and reputation come strictly from verifiable contributions tracked in the idempotent reputation_events ledger—shipping public projects, completing collaborations and milestones, gaining unique profile followers (+1 XP per follower), referring new verified members (+5 XP per successful referral), and posting discussions or comments within daily anti-spam caps. Project upvotes grant 0 XP, and token volume or price never affects reputation.',
    actionHref: '/leaderboard',
    actionLabel: 'Explore Leaderboard',
  },
  {
    id: 'followers-referrals-xp',
    category: 'Reputation',
    question: 'How do follower XP (+1 XP) and referral rewards (+5 XP) work?',
    answer:
      'Whenever a new active user follows your PumpTek profile, you earn +1 XP / REP once per unique follower (unfollowing and re-following does not farm duplicate XP). From your Dashboard Referrals tab, share your unique referral link (/register?ref=...). When a new member signs up with your code and completes email or OAuth verification, you earn +5 XP / REP per verified referral. Self-referrals and already-registered accounts are blocked automatically.',
    actionHref: '/dashboard',
    actionLabel: 'Open Referral Dashboard',
  },
  {
    id: 'blocking-reporting',
    category: 'Safety',
    question: 'How do I block a user or report suspicious launches and spam?',
    answer:
      'Use the Report button on projects, discussions, comments, launches, or user profiles to notify moderators via the audited report queue. In direct messaging (/messages), you can also block any user to immediately stop incoming messages at the database level.',
    actionHref: '/community',
    actionLabel: 'Visit Community',
  },
];

export function HelpCenter({ rules }: { rules: ReputationRuleSpec }) {
  const [category, setCategory] = React.useState<TopicCategory>('All');
  const [query, setQuery] = React.useState('');
  const [openIds, setOpenIds] = React.useState<Record<string, boolean>>({
    roles: true,
    'wallet-verify': true,
  });

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQS.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  function toggleItem(id: string) {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="space-y-10">
      {/* Quick Guides */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: FolderGit2,
            title: 'Developers: Ship & Partner',
            body: 'Create your project with a GitHub repo, demo, tech stack, and milestone roadmap, then set availability to Seeking Pump.fun Creator.',
            href: '/projects/new' as Route,
            cta: 'Publish project',
          },
          {
            icon: Handshake,
            title: 'Creators: Propose Collaborations',
            body: 'Explore vetted builds, submit structured launch partnership terms, iterate immutable versions safely, and publish only with mutual consent.',
            href: '/collaborations/new' as Route,
            cta: 'New proposal',
          },
          {
            icon: KeyRound,
            title: 'Non-Custodial Wallet Attribution',
            body: 'Verify public Solana wallet ownership with a 5-minute signed message challenge—zero seed phrases, zero private keys, zero automated trades.',
            href: '/dashboard' as Route,
            cta: 'Open wallet panel',
          },
        ].map((card) => (
          <div
            key={card.title}
            className="flex flex-col justify-between rounded-2xl border border-line bg-panel p-6"
          >
            <div>
              <div className="grid h-10 w-10 place-items-center rounded-xl border border-mint/25 bg-mint/10 text-mint">
                <card.icon size={19} />
              </div>
              <h2 className="mt-4 text-base font-semibold text-foreground">
                {card.title}
              </h2>
              <p className="mt-2 text-xs leading-6 text-muted">{card.body}</p>
            </div>
            <Link
              href={card.href}
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-mint hover:underline"
            >
              {card.cta} →
            </Link>
          </div>
        ))}
      </section>

      {/* Search & FAQ */}
      <section className="space-y-5">
        <div className="rounded-2xl border border-line bg-panel p-5 space-y-4">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search help topics (e.g. wallet, agreements, GitHub, XP, moderation)…"
              aria-label="Search help center topics"
              className="w-full rounded-xl border border-line bg-ink py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-slate-500 focus:border-mint focus:outline-none focus:ring-2 focus:ring-mint/20"
            />
          </div>

          <div
            role="tablist"
            aria-label="Help topic categories"
            className="flex flex-wrap gap-2"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat)}
                  className={cn(
                    'rounded-xl px-3 py-1.5 text-xs font-medium transition',
                    active
                      ? 'bg-mint text-ink font-semibold'
                      : 'border border-line bg-ink text-muted hover:border-mint/40 hover:text-foreground'
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={HelpCircle}
            title="No matching help topics"
            description="Try clearing your search filter or ask a question in Community Discussions."
            action={
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                }}
                className="rounded-xl border border-line bg-elevated px-4 py-2 text-xs font-semibold text-foreground hover:border-mint/50"
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((item) => {
              const isOpen = Boolean(openIds[item.id] || query.trim().length > 0);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-line bg-panel overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleItem(item.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-white/[0.02]"
                  >
                    <div className="space-y-1">
                      <Badge tone="default">{item.category}</Badge>
                      <p className="text-sm font-semibold text-foreground sm:text-base">
                        {item.question}
                      </p>
                    </div>
                    <span className="shrink-0 text-muted">
                      {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-line/60 bg-ink/40 px-5 py-4 space-y-3">
                      <p className="text-sm leading-7 text-muted">
                        {item.answer}
                      </p>
                      {item.actionHref && item.actionLabel && (
                        <Link
                          href={item.actionHref}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-mint hover:underline"
                        >
                          {item.actionLabel} →
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live Reputation Rules Reference */}
      <section className="rounded-3xl border border-line bg-panel p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trophy size={20} className="text-mint" />
            <h2 className="text-xl font-bold text-foreground">
              Reputation Scoring Rules ({rules.version})
            </h2>
          </div>
          <Badge tone="mint">Non-Purchasable · Idempotent</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2.5 pr-4 font-semibold">Event</th>
                <th className="py-2.5 pr-4 font-semibold">XP / Points</th>
                <th className="py-2.5 pr-4 font-semibold">Rate Cap</th>
                <th className="py-2.5 font-semibold">Criteria</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {rules.events.map((ev) => (
                <tr key={ev.eventType}>
                  <td className="py-3 pr-4 font-mono text-xs text-mint">
                    {ev.eventType}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-foreground">
                    +{ev.xp} XP
                  </td>
                  <td className="py-3 pr-4 text-muted">{ev.cap}</td>
                  <td className="py-3 text-muted">{ev.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-line bg-ink/60 p-4 text-xs leading-6 text-muted">
          <p className="font-semibold text-foreground">What never grants XP:</p>
          <ul className="mt-1 list-disc pl-5 space-y-1">
            {rules.excluded.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Still need help */}
      <section className="rounded-2xl border border-line bg-gradient-to-r from-panel to-elevated p-6 sm:p-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-mint text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck size={15} />
            Need Further Assistance?
          </div>
          <h2 className="text-lg font-bold text-foreground">
            Ask the community or review platform policies
          </h2>
          <p className="text-xs leading-6 text-muted">
            Post technical questions in Community Discussions or flag suspicious
            activity with the in-app Report button.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            href="/community"
            className="inline-flex items-center gap-1.5 rounded-xl bg-mint px-4 py-2.5 text-xs font-semibold text-ink hover:bg-emerald-300"
          >
            <Rocket size={14} />
            Open Community
          </Link>
          <Link
            href="/privacy"
            className="rounded-xl border border-line bg-ink px-4 py-2.5 text-xs font-medium text-foreground hover:border-mint/50"
          >
            Privacy Policy
          </Link>
          <Link
            href="/terms"
            className="rounded-xl border border-line bg-ink px-4 py-2.5 text-xs font-medium text-foreground hover:border-mint/50"
          >
            Terms of Service
          </Link>
        </div>
      </section>
    </div>
  );
}
