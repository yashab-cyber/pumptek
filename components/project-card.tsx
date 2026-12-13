import Link from 'next/link';
import type { Route } from 'next';
import { ArrowUpRight, CheckCircle2, Sparkles, Users } from 'lucide-react';
import type { ProjectCardItem } from '@/lib/services/projects.service';
import { Badge } from '@/components/ui/badge';

const AVAILABILITY_LABELS: Record<string, string> = {
  OPEN_TO_PARTNERSHIPS: 'Open to partnerships',
  SEEKING_PUMP_CREATOR: 'Seeking Pump.fun creator',
  SEEKING_DEVELOPERS: 'Seeking developers',
  SEEKING_COMMUNITY: 'Seeking community',
  NOT_AVAILABLE: 'Not available',
};

export function ProjectCard({ project }: { project: ProjectCardItem }) {
  const detailHref = `/projects/${project.slug}` as Route;
  const ownerName =
    project.owner?.display_name ?? project.owner?.username ?? 'Builder';

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-line bg-panel p-5 transition hover:-translate-y-0.5 hover:border-mint/40 hover:shadow-glow">
      <div>
        <div className="mb-4 flex items-start justify-between gap-3">
          {project.logo_url ? (
            <img
              src={project.logo_url}
              alt={`${project.name} logo`}
              className="h-11 w-11 rounded-xl border border-line object-cover"
            />
          ) : (
            <div className="grid h-11 w-11 place-items-center rounded-xl border border-mint/20 bg-mint/10 text-mint">
              <Sparkles size={19} />
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-1.5">
            <Badge tone="default">{project.dev_status}</Badge>
            {project.collaboration_availability !== 'NOT_AVAILABLE' && (
              <Badge tone="mint">
                {AVAILABILITY_LABELS[project.collaboration_availability] ??
                  'Open'}
              </Badge>
            )}
          </div>
        </div>

        <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
          {project.category?.name ?? 'Technology'}
        </p>

        <Link
          href={detailHref}
          className="mt-1 inline-flex items-center gap-1.5 text-lg font-semibold text-foreground group-hover:text-mint"
        >
          <span>{project.name}</span>
          {project.github_verified && (
            <CheckCircle2
              size={15}
              className="text-mint"
              aria-label="GitHub repository verified"
            />
          )}
        </Link>

        <p className="mt-1.5 line-clamp-2 text-sm leading-5 text-muted">
          {project.tagline}
        </p>

        {project.tech_stack.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {project.tech_stack.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-line/70 bg-elevated px-2 py-0.5 text-[11px] text-slate-300"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-line/70 pt-3.5 text-xs text-muted">
        <span className="truncate">
          by{' '}
          {project.owner?.username ? (
            <Link
              href={`/u/${project.owner.username}` as Route}
              className="font-medium text-slate-300 hover:text-mint"
            >
              {ownerName}
            </Link>
          ) : (
            <span className="font-medium text-slate-300">{ownerName}</span>
          )}
        </span>

        <span className="flex items-center gap-3 shrink-0">
          <span title="Support votes">↑ {project.votes_count}</span>
          <span
            title="Collaboration requests"
            className="inline-flex items-center gap-1"
          >
            <Users size={12} />
            {project.collaborations_count}
          </span>
          <Link
            href={detailHref}
            aria-label={`View ${project.name}`}
            className="text-mint hover:text-emerald-300"
          >
            <ArrowUpRight size={16} />
          </Link>
        </span>
      </div>
    </article>
  );
}
