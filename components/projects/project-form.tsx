'use client';

import * as React from 'react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { Upload } from 'lucide-react';
import type { Tables } from '@/types/database';
import { parseCommaList } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export function ProjectForm({
  categories,
  initialProject,
}: {
  categories: Tables<'project_categories'>[];
  initialProject?: Tables<'projects'>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const isEditing = Boolean(initialProject);

  const [name, setName] = React.useState(initialProject?.name ?? '');
  const [tagline, setTagline] = React.useState(initialProject?.tagline ?? '');
  const [description, setDescription] = React.useState(
    initialProject?.description ?? ''
  );
  const [categoryId, setCategoryId] = React.useState(
    initialProject?.category_id ?? categories[0]?.id ?? ''
  );
  const [techStackRaw, setTechStackRaw] = React.useState(
    (initialProject?.tech_stack ?? []).join(', ')
  );
  const [logoUrl, setLogoUrl] = React.useState(initialProject?.logo_url ?? '');
  const [bannerUrl, setBannerUrl] = React.useState(
    initialProject?.banner_url ?? ''
  );
  const [githubUrl, setGithubUrl] = React.useState(
    initialProject?.github_url ?? ''
  );
  const [demoUrl, setDemoUrl] = React.useState(initialProject?.demo_url ?? '');
  const [docsUrl, setDocsUrl] = React.useState(initialProject?.docs_url ?? '');
  const [websiteUrl, setWebsiteUrl] = React.useState(
    initialProject?.website_url ?? ''
  );
  const [devStatus, setDevStatus] = React.useState(
    initialProject?.dev_status ?? 'PROTOTYPE'
  );
  const [visibility, setVisibility] = React.useState(
    initialProject?.visibility ?? 'PUBLIC'
  );
  const [availability, setAvailability] = React.useState(
    initialProject?.collaboration_availability ?? 'SEEKING_PUMP_CREATOR'
  );
  const [preferredPartnershipType, setPreferredPartnershipType] =
    React.useState(initialProject?.preferred_partnership_type ?? '');

  const [uploadingField, setUploadingField] = React.useState<
    'logo' | 'banner' | null
  >(null);
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleMediaUpload(
    field: 'logo' | 'banner',
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('bucket', 'project-media');
      formData.append('file', file);
      const res = await fetch('/api/uploads/media', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to upload image.');
        return;
      }
      if (field === 'logo') setLogoUrl(json.data.publicUrl);
      else setBannerUrl(json.data.publicUrl);
      toast({
        title: field === 'logo' ? 'Logo uploaded' : 'Banner uploaded',
        tone: 'success',
      });
    } catch {
      setErrorMsg('Upload failed due to a network error.');
    } finally {
      setUploadingField(null);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const payload = {
        name: name.trim(),
        tagline: tagline.trim(),
        description: description.trim(),
        categoryId,
        techStack: parseCommaList(techStackRaw, 15),
        logoUrl: logoUrl.trim() || null,
        bannerUrl: bannerUrl.trim() || null,
        githubUrl: githubUrl.trim() || null,
        demoUrl: demoUrl.trim() || null,
        docsUrl: docsUrl.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        devStatus,
        visibility,
        collaborationAvailability: availability,
        preferredPartnershipType: preferredPartnershipType.trim() || null,
      };

      const endpoint = isEditing
        ? `/api/projects/${initialProject!.id}`
        : '/api/projects';
      const method = isEditing ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to save project.');
        return;
      }

      toast({
        title: isEditing ? 'Project updated' : 'Project published',
        description: `"${json.data.name}" has been saved.`,
        tone: 'success',
      });
      router.push(`/projects/${json.data.slug}` as Route);
      router.refresh();
    } catch {
      setErrorMsg('Unexpected error saving project.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      <div className="rounded-2xl border border-line bg-panel p-6 space-y-5">
        <h2 className="text-base font-semibold text-foreground">
          Project Identity
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Project Name *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sentinel CLI"
            required
          />
          <Select
            label="Category *"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
        </div>

        <Input
          label="Short Tagline * (10–180 characters)"
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          placeholder="Concise summary of what your technology does"
          required
        />

        <Textarea
          label="Full Description * (minimum 30 characters)"
          rows={6}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explain the problem, architecture, current capabilities, and what kind of partner or community you want to build with."
          required
        />

        <Input
          label="Technology Stack (comma-separated)"
          value={techStackRaw}
          onChange={(e) => setTechStackRaw(e.target.value)}
          placeholder="TypeScript, Next.js, Rust, Solana, Python"
        />
      </div>

      <div className="rounded-2xl border border-line bg-panel p-6 space-y-5">
        <h2 className="text-base font-semibold text-foreground">
          Links & Media
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="GitHub Repository URL"
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder="https://github.com/org/repo"
          />
          <Input
            label="Live Demo URL"
            value={demoUrl}
            onChange={(e) => setDemoUrl(e.target.value)}
            placeholder="https://demo.example.com"
          />
          <Input
            label="Documentation URL"
            value={docsUrl}
            onChange={(e) => setDocsUrl(e.target.value)}
            placeholder="https://docs.example.com"
          />
          <Input
            label="Website URL"
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://example.com"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Input
              label="Logo URL"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://..."
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium hover:border-mint/50">
              <Upload size={13} className="text-mint" />
              {uploadingField === 'logo'
                ? 'Uploading logo…'
                : 'Upload logo (PNG/JPG/WebP)'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleMediaUpload('logo', e)}
                disabled={uploadingField !== null}
                className="sr-only"
              />
            </label>
          </div>
          <div className="space-y-2">
            <Input
              label="Banner URL"
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              placeholder="https://..."
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium hover:border-mint/50">
              <Upload size={13} className="text-mint" />
              {uploadingField === 'banner'
                ? 'Uploading banner…'
                : 'Upload banner (PNG/JPG/WebP)'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleMediaUpload('banner', e)}
                disabled={uploadingField !== null}
                className="sr-only"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-6 space-y-5">
        <h2 className="text-base font-semibold text-foreground">
          Status & Partnership Settings
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Development Status"
            value={devStatus}
            onChange={(e) => setDevStatus(e.target.value)}
          >
            <option value="IDEA">Idea</option>
            <option value="PROTOTYPE">Prototype</option>
            <option value="DEVELOPMENT">Development</option>
            <option value="BETA">Beta</option>
            <option value="LIVE">Live</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
          <Select
            label="Visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value)}
          >
            <option value="PUBLIC">Public</option>
            <option value="UNLISTED">Unlisted (direct link)</option>
            <option value="DRAFT">Draft (private)</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
          <Select
            label="Collaboration Availability"
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
          >
            <option value="SEEKING_PUMP_CREATOR">
              Seeking Pump.fun creator
            </option>
            <option value="OPEN_TO_PARTNERSHIPS">Open to partnerships</option>
            <option value="SEEKING_DEVELOPERS">Seeking developers</option>
            <option value="SEEKING_COMMUNITY">Seeking community</option>
            <option value="NOT_AVAILABLE">Not currently available</option>
          </Select>
        </div>

        <Input
          label="Preferred Partnership Type"
          value={preferredPartnershipType}
          onChange={(e) => setPreferredPartnershipType(e.target.value)}
          placeholder="e.g. Community launch strategist + co-marketing partner"
        />
      </div>

      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="lg" loading={saving}>
          {isEditing ? 'Save Changes' : 'Publish Project'}
        </Button>
      </div>
    </form>
  );
}
