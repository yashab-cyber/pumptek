import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import {
  getProjectBySlug,
  listProjectCategories,
} from '@/lib/services/projects.service';
import { ProjectForm } from '@/components/projects/project-form';

type Props = { params: Promise<{ slug: string }> };

export const metadata: Metadata = {
  title: 'Edit Project',
};

export default async function EditProjectPage({ params }: Props) {
  const { slug } = await params;
  const { actor } = await getCurrentActor();
  if (!actor) {
    redirect(`/login?redirectTo=/projects/${slug}/edit`);
  }

  const [detail, categories] = await Promise.all([
    getProjectBySlug(slug, actor.authUser.id),
    listProjectCategories(),
  ]);

  if (!detail) notFound();
  if (detail.project.owner_id !== actor.authUser.id && !actor.isAdmin) {
    redirect(`/projects/${slug}`);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-mint">
          Manage Project
        </p>
        <h1 className="text-3xl font-bold text-foreground">
          Edit {detail.project.name}
        </h1>
      </div>

      <ProjectForm categories={categories} initialProject={detail.project} />
    </div>
  );
}
