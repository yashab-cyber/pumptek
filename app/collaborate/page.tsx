import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { ArrowUpRight, Handshake, ShieldCheck, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Collaborate',
};

export const dynamic = 'force-dynamic';

export default async function CollaboratePage() {
  const supabase = await createClient();
  const { data: publicCollabs } = await supabase
    .from('collaborations')
    .select(
      `
      id, title, status, updated_at,
      project:projects!collaborations_project_id_fkey(name, slug)
    `
    )
    .eq('is_public', true)
    .in('status', ['ACCEPTED', 'ACTIVE', 'COMPLETED'])
    .order('updated_at', { ascending: false })
    .limit(6);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 space-y-14">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-mint/20 bg-mint/10 text-mint">
          <Handshake size={27} />
        </div>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-mint">
          Collaboration Engine
        </p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">
          Structured partnerships before public launch
        </h1>
        <p className="mt-4 text-sm leading-7 text-muted sm:text-base">
          Technology developers bring products and software. Pump.fun creators
          bring launch strategy and community growth. PumpTek captures every
          proposal revision in an immutable agreement history before anything
          becomes public.
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/collaborations/new"
            className="inline-flex items-center gap-2 rounded-xl bg-mint px-5 py-3 text-sm font-semibold text-ink hover:bg-emerald-300"
          >
            Start a proposal
            <ArrowUpRight size={16} />
          </Link>
          <Link
            href="/collaborations"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-5 py-3 text-sm font-semibold hover:border-mint/50"
          >
            Open workspace
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: Users,
            title: '1. Submit Structured Proposal',
            desc: 'Define partnership objectives, dev vs. community responsibilities, timelines, and proposed launch strategy.',
          },
          {
            icon: Handshake,
            title: '2. Negotiate Immutable Versions',
            desc: 'Every counter-proposal creates a new version snapshot—existing approved terms are never altered silently.',
          },
          {
            icon: ShieldCheck,
            title: '3. Mutual Approval & Consent',
            desc: 'Both parties sign off explicitly and independently opt in before the collaboration or token launch goes public.',
          },
        ].map((step) => (
          <div
            key={step.title}
            className="rounded-2xl border border-line bg-panel p-6"
          >
            <step.icon className="text-mint" size={22} />
            <h2 className="mt-4 text-base font-semibold text-foreground">
              {step.title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">{step.desc}</p>
          </div>
        ))}
      </div>

      {publicCollabs && publicCollabs.length > 0 && (
        <section>
          <h2 className="mb-4 text-xl font-bold text-foreground">
            Mutually approved public collaborations
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {publicCollabs.map((c) => {
              const proj = c.project as { name: string; slug: string } | null;
              return (
                <div
                  key={c.id}
                  className="rounded-2xl border border-line bg-panel p-5"
                >
                  <Badge tone="mint">{c.status}</Badge>
                  <h3 className="mt-3 font-semibold text-foreground">
                    {c.title}
                  </h3>
                  {proj && (
                    <Link
                      href={`/projects/${proj.slug}` as Route}
                      className="mt-2 inline-block text-xs text-mint hover:underline"
                    >
                      Project: {proj.name} →
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
