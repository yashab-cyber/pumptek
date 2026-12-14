import { createClient } from '@/lib/supabase/server';
import { createProjectSlug } from '@/lib/validation/common';
import type {
  ProjectMutationInput,
  ProjectPatchInput,
  ProjectQueryInput,
} from '@/lib/validation/projects';
import type { Tables, TablesUpdate } from '@/types/database';

export type ProjectCardItem = {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  logo_url: string | null;
  tech_stack: string[];
  dev_status: string;
  visibility: string;
  collaboration_availability: string;
  github_verified: boolean;
  is_featured: boolean;
  votes_count: number;
  followers_count: number;
  collaborations_count: number;
  comments_count: number;
  created_at: string;
  category: { id: string; slug: string; name: string } | null;
  owner: {
    id: string;
    username: string | null;
    display_name: string | null;
    avatar_url: string | null;
    is_verified: boolean;
  } | null;
};

const PROJECT_CARD_SELECT = `
  id,
  slug,
  name,
  tagline,
  logo_url,
  tech_stack,
  dev_status,
  visibility,
  collaboration_availability,
  github_verified,
  is_featured,
  votes_count,
  followers_count,
  collaborations_count,
  comments_count,
  created_at,
  category:project_categories!projects_category_id_fkey(id, slug, name),
  owner:users!projects_owner_id_fkey(id, username, display_name, avatar_url, is_verified)
`;

export async function listProjectCategories(): Promise<
  Tables<'project_categories'>[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('project_categories')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function searchProjects(
  input: ProjectQueryInput
): Promise<{ items: ProjectCardItem[]; total: number }> {
  const supabase = await createClient();

  let categoryIdFilter: string | null = null;
  if (input.category) {
    const { data: cat } = await supabase
      .from('project_categories')
      .select('id')
      .eq('slug', input.category)
      .maybeSingle();
    if (!cat) {
      return { items: [], total: 0 };
    }
    categoryIdFilter = cat.id;
  }

  let query = supabase
    .from('projects')
    .select(PROJECT_CARD_SELECT, { count: 'exact' })
    .is('deleted_at', null)
    .eq('visibility', 'PUBLIC')
    .eq('moderation_status', 'APPROVED');

  if (categoryIdFilter) {
    query = query.eq('category_id', categoryIdFilter);
  }
  if (input.devStatus) {
    query = query.eq('dev_status', input.devStatus);
  }
  if (input.availability) {
    query = query.eq('collaboration_availability', input.availability);
  }
  if (input.tech) {
    query = query.contains('tech_stack', [input.tech]);
  }
  if (input.q) {
    query = query.textSearch('search_vector', input.q, {
      type: 'websearch',
      config: 'english',
    });
  }

  switch (input.sort) {
    case 'votes':
      query = query.order('votes_count', { ascending: false });
      break;
    case 'collaborations':
      query = query.order('collaborations_count', { ascending: false });
      break;
    case 'trending':
      query = query
        .order('is_featured', { ascending: false })
        .order('votes_count', { ascending: false })
        .order('created_at', { ascending: false });
      break;
    case 'recent':
    default:
      query = query.order('created_at', { ascending: false });
      break;
  }

  const from = (input.page - 1) * input.limit;
  const to = from + input.limit - 1;
  const { data, count, error } = await query.range(from, to);

  if (error) throw new Error(error.message);

  return {
    items: (data ?? []) as unknown as ProjectCardItem[],
    total: count ?? 0,
  };
}

export async function getProjectBySlug(
  slug: string,
  viewerUserId: string | null
) {
  const supabase = await createClient();

  const { data: project, error } = await supabase
    .from('projects')
    .select(
      `
      *,
      category:project_categories!projects_category_id_fkey(id, slug, name),
      owner:users!projects_owner_id_fkey(id, username, display_name, avatar_url, bio, github_username, github_url, x_username, x_url, is_verified, primary_role)
    `
    )
    .eq('slug', slug)
    .is('deleted_at', null)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!project) return null;

  const [milestonesRes, commentsRes, launchesRes] = await Promise.all([
    supabase
      .from('project_milestones')
      .select('*')
      .eq('project_id', project.id)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('comments')
      .select(
        `
        id, body, parent_id, created_at, author_id,
        author:users!comments_author_id_fkey(id, username, display_name, avatar_url, primary_role, is_verified)
      `
      )
      .eq('project_id', project.id)
      .is('deleted_at', null)
      .eq('moderation_status', 'APPROVED')
      .order('created_at', { ascending: true })
      .limit(100),
    supabase
      .from('token_launches')
      .select('id, token_name, token_symbol, launch_status, verification_tier, pump_fun_url, mint_address')
      .eq('project_id', project.id)
      .eq('is_public', true)
      .eq('agreement_confirmed', true)
      .is('deleted_at', null),
  ]);

  let viewerState = {
    voted: false,
    bookmarked: false,
    following: false,
  };

  if (viewerUserId) {
    const [voteRes, bookmarkRes, followRes] = await Promise.all([
      supabase
        .from('project_votes')
        .select('project_id')
        .eq('project_id', project.id)
        .eq('user_id', viewerUserId)
        .maybeSingle(),
      supabase
        .from('project_bookmarks')
        .select('project_id')
        .eq('project_id', project.id)
        .eq('user_id', viewerUserId)
        .maybeSingle(),
      supabase
        .from('project_follows')
        .select('project_id')
        .eq('project_id', project.id)
        .eq('user_id', viewerUserId)
        .maybeSingle(),
    ]);
    viewerState = {
      voted: Boolean(voteRes.data),
      bookmarked: Boolean(bookmarkRes.data),
      following: Boolean(followRes.data),
    };
  }

  return {
    project,
    milestones: milestonesRes.data ?? [],
    comments: commentsRes.data ?? [],
    launches: launchesRes.data ?? [],
    viewerState,
  };
}

export async function createProject(
  ownerId: string,
  input: ProjectMutationInput
): Promise<Tables<'projects'>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('projects')
    .insert({
      owner_id: ownerId,
      slug: createProjectSlug(input.name),
      name: input.name,
      tagline: input.tagline,
      description: input.description,
      category_id: input.categoryId,
      tech_stack: input.techStack,
      logo_url: input.logoUrl ?? null,
      banner_url: input.bannerUrl ?? null,
      github_url: input.githubUrl ?? null,
      demo_url: input.demoUrl ?? null,
      docs_url: input.docsUrl ?? null,
      website_url: input.websiteUrl ?? null,
      dev_status: input.devStatus,
      visibility: input.visibility,
      collaboration_availability: input.collaborationAvailability,
      preferred_partnership_type: input.preferredPartnershipType ?? null,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function updateProject(
  projectId: string,
  actorId: string,
  isAdmin: boolean,
  input: ProjectPatchInput
): Promise<Tables<'projects'> | 'NOT_FOUND' | 'FORBIDDEN'> {
  const supabase = await createClient();

  const { data: existing, error: fetchError } = await supabase
    .from('projects')
    .select('id, owner_id, deleted_at')
    .eq('id', projectId)
    .maybeSingle();

  if (fetchError) throw new Error(fetchError.message);
  if (!existing || existing.deleted_at) return 'NOT_FOUND';
  if (existing.owner_id !== actorId && !isAdmin) return 'FORBIDDEN';

  const patch: TablesUpdate<'projects'> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.tagline !== undefined) patch.tagline = input.tagline;
  if (input.description !== undefined) patch.description = input.description;
  if (input.categoryId !== undefined) patch.category_id = input.categoryId;
  if (input.techStack !== undefined) patch.tech_stack = input.techStack;
  if (input.logoUrl !== undefined) patch.logo_url = input.logoUrl;
  if (input.bannerUrl !== undefined) patch.banner_url = input.bannerUrl;
  if (input.githubUrl !== undefined) patch.github_url = input.githubUrl;
  if (input.demoUrl !== undefined) patch.demo_url = input.demoUrl;
  if (input.docsUrl !== undefined) patch.docs_url = input.docsUrl;
  if (input.websiteUrl !== undefined) patch.website_url = input.websiteUrl;
  if (input.devStatus !== undefined) patch.dev_status = input.devStatus;
  if (input.visibility !== undefined) patch.visibility = input.visibility;
  if (input.collaborationAvailability !== undefined) {
    patch.collaboration_availability = input.collaborationAvailability;
  }
  if (input.preferredPartnershipType !== undefined) {
    patch.preferred_partnership_type = input.preferredPartnershipType;
  }

  const { data, error } = await supabase
    .from('projects')
    .update(patch)
    .eq('id', projectId)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function softDeleteProject(
  projectId: string,
  actorId: string,
  isAdmin: boolean
): Promise<'DELETED' | 'NOT_FOUND' | 'FORBIDDEN'> {
  const supabase = await createClient();

  const { data: existing, error: fetchError } = await supabase
    .from('projects')
    .select('id, owner_id, deleted_at')
    .eq('id', projectId)
    .maybeSingle();

  if (fetchError) throw new Error(fetchError.message);
  if (!existing || existing.deleted_at) return 'NOT_FOUND';
  if (existing.owner_id !== actorId && !isAdmin) return 'FORBIDDEN';

  const { error } = await supabase
    .from('projects')
    .update({
      deleted_at: new Date().toISOString(),
      visibility: 'ARCHIVED',
    })
    .eq('id', projectId);

  if (error) throw new Error(error.message);
  return 'DELETED';
}

export async function toggleProjectRelation(
  table: 'project_votes' | 'project_bookmarks' | 'project_follows',
  projectId: string,
  userId: string
): Promise<{ active: boolean }> {
  const supabase = await createClient();

  const { data: project } = await supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!project) {
    throw new Error('PROJECT_NOT_FOUND');
  }

  const { data: existing } = await supabase
    .from(table)
    .select('project_id')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from(table)
      .delete()
      .eq('project_id', projectId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return { active: false };
  }

  const { error } = await supabase
    .from(table)
    .insert({ project_id: projectId, user_id: userId });
  if (error) throw new Error(error.message);
  return { active: true };
}
