import type { Metadata } from 'next';
import Link from 'next/link';
import type { Route } from 'next';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Github,
  Globe,
  Rocket,
} from 'lucide-react';
import { getCurrentActor } from '@/lib/security/auth';
import { getProjectBySlug } from '@/lib/services/projects.service';
import { Badge } from '@/components/ui/badge';
import { ProjectActions } from '@/components/projects/project-actions';
import {
  ProjectComments,
  type CommentItem,
} from '@/components/projects/project-comments';
import { ProjectMilestones } from '@/components/projects/project-milestones';
import { XAccountLink } from '@/components/profiles/x-account-link';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const data = await getProjectBySlug(slug, null);
    return {
      title: data?.project.name ?? 'Project',
      description: data?.project.tagline,
    };
  } catch {
    return { title: 'Project' };
  }
}

export const dynamic = 'force-dynamic';

export default async function ProjectDetailPage({ params }: Props) {
  const { slug } = await params;
  const { actor } = await getCurrentActor();

  const detail = await getProjectBySlug(slug, actor?.authUser.id ?? null);
  if (!detail) notFound();

  const { project, milestones, comments, launches, viewerState } = detail;
  const isOwner = actor?.authUser.id === project.owner_id;
  const ownerObj = project.owner as {
    id: string;
    username: string | null;
    display_name: string | null;
    avatar_url: string | null;
    bio: string | null;
    github_username: string | null;
    github_url: string | null;
    x_username: string | null;
    x_url: string | null;
    is_verified: boolean;
    primary_role: string;
  } | null;
  const categoryObj = project.category as {
    id: string;
    slug: string;
    name: string;
  } | null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link
        href="/projects"
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft size={15} />
        Back to marketplace
      </Link>

      <div className="mt-6 overflow-hidden rounded-3xl border border-line bg-panel shadow-card">
        {project.banner_url && (
          <img
            src={project.banner_url}
            alt={`${project.name} banner`}
            className="h-52 w-full border-b border-line object-cover"
          />
        )}

        <div className="p-6 sm:p-9 space-y-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              {project.logo_url && (
                <img
                  src={project.logo_url}
                  alt={`${project.name} logo`}
                  className="h-14 w-14 shrink-0 rounded-2xl border border-line object-cover"
                />
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="mint">
                    {categoryObj?.name ?? 'Technology'}
                  </Badge>
                  <Badge tone="default">{project.dev_status}</Badge>
                  {project.visibility !== 'PUBLIC' && (
                    <Badge tone="amber">{project.visibility}</Badge>
                  )}
                  {project.github_verified && (
                    <Badge tone="emerald">
                      <CheckCircle2 size={12} />
                      GitHub Verified
                    </Badge>
                  )}
                </div>

                <h1 className="mt-3 text-3xl font-bold text-foreground sm:text-4xl">
                  {project.name}
                </h1>
                <p className="mt-2 text-base text-muted">{project.tagline}</p>
              </div>
            </div>
          </div>

          <ProjectActions
            projectId={project.id}
            projectSlug={project.slug}
            projectName={project.name}
            ownerId={project.owner_id}
            hasGithubUrl={Boolean(project.github_url)}
            githubVerified={project.github_verified}
            visibility={project.visibility}
            isAuthenticated={Boolean(actor)}
            isOwner={isOwner}
            initialVoted={viewerState.voted}
            initialBookmarked={viewerState.bookmarked}
            initialFollowing={viewerState.following}
            initialVotesCount={project.votes_count}
            initialFollowersCount={project.followers_count}
          />

          {project.tech_stack.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {project.tech_stack.map((tech) => (
                <span
                  key={tech}
                  className="rounded-lg border border-line bg-elevated px-3 py-1 text-xs font-medium text-slate-200"
                >
                  {tech}
                </span>
              ))}
            </div>
          )}

          <div className="border-t border-line/70 pt-6">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">
              Project Overview
            </h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-200">
              {project.description}
            </p>
          </div>

          {(project.github_url ||
            project.demo_url ||
            project.docs_url ||
            project.website_url) && (
            <div className="flex flex-wrap gap-2.5 border-t border-line/70 pt-6">
              {project.github_url && (
                <a
                  href={project.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-ink px-4 py-2 text-xs font-medium hover:border-mint/50"
                >
                  <Github size={15} />
                  Repository
                  <ExternalLink size={12} />
                </a>
              )}
              {project.demo_url && (
                <a
                  href={project.demo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-ink px-4 py-2 text-xs font-medium hover:border-mint/50"
                >
                  Live Demo
                  <ExternalLink size={12} />
                </a>
              )}
              {project.docs_url && (
                <a
                  href={project.docs_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-ink px-4 py-2 text-xs font-medium hover:border-mint/50"
                >
                  <BookOpen size={15} />
                  Docs
                  <ExternalLink size={12} />
                </a>
              )}
              {project.website_url && (
                <a
                  href={project.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-ink px-4 py-2 text-xs font-medium hover:border-mint/50"
                >
                  <Globe size={15} />
                  Website
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          )}

          {/* Partnership & Creator Owner Box */}
          <div className="grid gap-4 border-t border-line/70 pt-6 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-ink/50 p-4">
              <p className="text-[11px] uppercase tracking-wider text-muted">
                Builder / Owner
              </p>
              <div className="mt-2 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-foreground">
                    {ownerObj?.display_name ??
                      ownerObj?.username ??
                      'Community builder'}
                  </p>
                  <p className="text-xs text-muted">
                    {ownerObj?.primary_role ?? 'DEVELOPER'}
                  </p>
                  {ownerObj?.x_url && (
                    <div className="mt-1.5">
                      <XAccountLink
                        xUrl={ownerObj.x_url}
                        xUsername={ownerObj.x_username}
                        compact
                      />
                    </div>
                  )}
                </div>
                {ownerObj?.username && (
                  <Link
                    href={`/u/${ownerObj.username}` as Route}
                    className="rounded-lg border border-line px-3 py-1.5 text-xs text-mint hover:border-mint/50"
                  >
                    View profile
                  </Link>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-mint/20 bg-mint/5 p-4">
              <p className="text-[11px] uppercase tracking-wider text-mint">
                Collaboration Status
              </p>
              <p className="mt-2 text-sm font-semibold text-foreground">
                {project.collaboration_availability.replace(/_/g, ' ')}
              </p>
              {project.preferred_partnership_type && (
                <p className="mt-1 text-xs text-muted">
                  Preferred: {project.preferred_partnership_type}
                </p>
              )}
            </div>
          </div>

          {launches.length > 0 && (
            <div className="border-t border-line/70 pt-6">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-mint">
                <Rocket size={15} />
                Approved Launch Records
              </h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {launches.map((launch) => (
                  <Link
                    key={launch.id}
                    href={`/launches/${launch.id}` as Route}
                    className="rounded-xl border border-line bg-ink/60 p-4 hover:border-mint/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground">
                        {launch.token_name}{' '}
                        <span className="text-muted">
                          ${launch.token_symbol}
                        </span>
                      </span>
                      <Badge tone="indigo">{launch.verification_tier}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Status: {launch.launch_status}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-line/70 pt-6">
            <ProjectMilestones
              projectId={project.id}
              initialMilestones={milestones}
              isOwner={isOwner}
            />
          </div>

          <div className="border-t border-line/70 pt-6">
            <ProjectComments
              targetType="project"
              targetId={project.id}
              initialComments={comments as unknown as CommentItem[]}
              isAuthenticated={Boolean(actor)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
