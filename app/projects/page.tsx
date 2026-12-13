import type { Metadata } from 'next';
import Link from 'next/link';
import { Code2, Plus, Search } from 'lucide-react';
import {
  listProjectCategories,
  searchProjects,
} from '@/lib/services/projects.service';
import { projectQuerySchema } from '@/lib/validation/projects';
import { ProjectCard } from '@/components/project-card';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Pagination } from '@/components/ui/pagination';

export const metadata: Metadata = {
  title: 'Project Marketplace',
};

export const dynamic = 'force-dynamic';

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    tech?: string;
    devStatus?: string;
    availability?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const parsed = projectQuerySchema.safeParse(params);
  const queryInput = parsed.success
    ? parsed.data
    : projectQuerySchema.parse({});

  let categories: Awaited<ReturnType<typeof listProjectCategories>> = [];
  let projectsResult: Awaited<ReturnType<typeof searchProjects>> = {
    items: [],
    total: 0,
  };
  let errorMessage: string | null = null;

  try {
    [categories, projectsResult] = await Promise.all([
      listProjectCategories(),
      searchProjects(queryInput),
    ]);
  } catch (err) {
    errorMessage =
      err instanceof Error ? err.message : 'Unable to query projects.';
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
            Project Marketplace
          </p>
          <h1 className="mt-2 text-3xl font-bold text-foreground sm:text-4xl">
            Explore technology projects
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Discover real software, AI tools, mobile apps, infrastructure, and
            open-source builds open to Pump.fun creator partnerships.
          </p>
        </div>

        <Link
          href="/projects/new"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-mint px-4 py-2.5 text-sm font-semibold text-ink hover:bg-emerald-300"
        >
          <Plus size={16} />
          Publish Project
        </Link>
      </div>

      {/* Search & Filter Controls */}
      <form
        method="GET"
        action="/projects"
        className="mt-8 grid gap-3 rounded-2xl border border-line bg-panel p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="relative lg:col-span-2">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-3 text-muted"
          />
          <input
            name="q"
            defaultValue={queryInput.q ?? ''}
            placeholder="Search projects, stack, descriptions..."
            className="w-full rounded-xl border border-line bg-ink/80 py-2.5 pl-9 pr-3 text-sm text-foreground placeholder:text-slate-500 focus:border-mint/60 focus:outline-none"
          />
        </div>

        <select
          name="category"
          defaultValue={queryInput.category ?? ''}
          className="rounded-xl border border-line bg-ink/90 px-3 py-2.5 text-sm text-foreground focus:border-mint/60 focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          name="devStatus"
          defaultValue={queryInput.devStatus ?? ''}
          className="rounded-xl border border-line bg-ink/90 px-3 py-2.5 text-sm text-foreground focus:border-mint/60 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="IDEA">Idea</option>
          <option value="PROTOTYPE">Prototype</option>
          <option value="DEVELOPMENT">Development</option>
          <option value="BETA">Beta</option>
          <option value="LIVE">Live</option>
          <option value="MAINTENANCE">Maintenance</option>
        </select>

        <select
          name="availability"
          defaultValue={queryInput.availability ?? ''}
          className="rounded-xl border border-line bg-ink/90 px-3 py-2.5 text-sm text-foreground focus:border-mint/60 focus:outline-none"
        >
          <option value="">Any Availability</option>
          <option value="SEEKING_PUMP_CREATOR">Seeking Pump creator</option>
          <option value="OPEN_TO_PARTNERSHIPS">Open to partnerships</option>
          <option value="SEEKING_DEVELOPERS">Seeking developers</option>
          <option value="SEEKING_COMMUNITY">Seeking community</option>
        </select>

        <div className="flex gap-2">
          <select
            name="sort"
            defaultValue={queryInput.sort}
            className="min-w-0 flex-1 rounded-xl border border-line bg-ink/90 px-3 py-2.5 text-sm text-foreground focus:border-mint/60 focus:outline-none"
          >
            <option value="recent">Recent</option>
            <option value="trending">Trending</option>
            <option value="votes">Most Supported</option>
            <option value="collaborations">Most Collabs</option>
          </select>
          <button
            type="submit"
            className="rounded-xl bg-mint px-4 py-2.5 text-xs font-semibold text-ink hover:bg-emerald-300"
          >
            Filter
          </button>
        </div>
      </form>

      {errorMessage ? (
        <div className="mt-8">
          <ErrorState
            title="Could not load projects"
            message={errorMessage}
          />
        </div>
      ) : projectsResult.items.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            icon={Code2}
            title="No matching projects found"
            description="Adjust your search filters or be the first builder to publish a project in this category."
            action={
              <Link
                href="/projects/new"
                className="rounded-xl bg-mint px-4 py-2 text-sm font-semibold text-ink hover:bg-emerald-300"
              >
                Publish a project
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projectsResult.items.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>

          <Pagination
            page={queryInput.page}
            limit={queryInput.limit}
            total={projectsResult.total}
            basePath="/projects"
            query={{
              q: queryInput.q,
              category: queryInput.category,
              tech: queryInput.tech,
              devStatus: queryInput.devStatus,
              availability: queryInput.availability,
              sort: queryInput.sort,
            }}
          />
        </>
      )}
    </div>
  );
}
