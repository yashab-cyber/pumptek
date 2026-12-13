import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { listProjectCategories } from '@/lib/services/projects.service';
import { ProjectForm } from '@/components/projects/project-form';
import { ErrorState } from '@/components/ui/states';

export const metadata: Metadata = {
  title: 'Publish Project',
};

export default async function NewProjectPage() {
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect('/login?redirectTo=/projects/new');
  }

  let categories: Awaited<ReturnType<typeof listProjectCategories>> = [];
  let loadError: string | null = null;
  try {
    categories = await listProjectCategories();
  } catch (err) {
    loadError =
      err instanceof Error ? err.message : 'Unable to load categories.';
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
          Marketplace Submission
        </p>
        <h1 className="text-3xl font-bold text-foreground">
          Publish a technology project
        </h1>
        <p className="text-sm text-muted">
          Showcase working software, repositories, demos, and collaboration
          readiness for Pump.fun creators and builders.
        </p>
      </div>

      {loadError ? (
        <ErrorState message={loadError} />
      ) : (
        <ProjectForm categories={categories} />
      )}
    </div>
  );
}
