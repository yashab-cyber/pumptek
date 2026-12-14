'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Code2, Gift, Sparkles, Upload, Users } from 'lucide-react';
import type { FullOwnProfile } from '@/lib/services/profiles.service';
import type { ReferrerPreview } from '@/lib/services/referrals.service';
import { parseCommaList } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/toast';

export function ProfileEditor({
  initial,
  isOnboarding = false,
  initialReferralCode = '',
  referredBy = null,
}: {
  initial: FullOwnProfile;
  isOnboarding?: boolean;
  initialReferralCode?: string;
  referredBy?: ReferrerPreview | null;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const user = initial.user;
  const dev = initial.developerProfile;
  const creator = initial.creatorProfile;
  const links = (creator?.community_links as Record<string, string> | null) ?? {};

  const [username, setUsername] = React.useState(user?.username ?? '');
  const [displayName, setDisplayName] = React.useState(user?.display_name ?? '');
  const [bio, setBio] = React.useState(user?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = React.useState(user?.avatar_url ?? '');
  const [websiteUrl, setWebsiteUrl] = React.useState(user?.website_url ?? '');
  const [primaryRole, setPrimaryRole] = React.useState<
    'COMMUNITY' | 'DEVELOPER' | 'CREATOR'
  >(
    user?.primary_role === 'DEVELOPER' || user?.primary_role === 'CREATOR'
      ? user.primary_role
      : 'DEVELOPER'
  );
  const [isDeveloper, setIsDeveloper] = React.useState(
    user?.is_developer ?? true
  );
  const [isCreator, setIsCreator] = React.useState(user?.is_creator ?? false);

  // Developer sub-profile fields
  const [devHeadline, setDevHeadline] = React.useState(dev?.headline ?? '');
  const [devSkills, setDevSkills] = React.useState(
    (dev?.skills ?? []).join(', ')
  );
  const [devStack, setDevStack] = React.useState(
    (dev?.tech_stack ?? []).join(', ')
  );
  const [devExperience, setDevExperience] = React.useState<
    'BEGINNER' | 'INTERMEDIATE' | 'SENIOR' | 'PRINCIPAL'
  >(
    (dev?.experience_level as
      | 'BEGINNER'
      | 'INTERMEDIATE'
      | 'SENIOR'
      | 'PRINCIPAL') ?? 'INTERMEDIATE'
  );
  const [devAvailability, setDevAvailability] = React.useState<
    'OPEN' | 'LIMITED' | 'BUSY' | 'NOT_AVAILABLE'
  >(
    (dev?.availability_status as
      | 'OPEN'
      | 'LIMITED'
      | 'BUSY'
      | 'NOT_AVAILABLE') ?? 'OPEN'
  );
  const [devPortfolio, setDevPortfolio] = React.useState(
    dev?.portfolio_url ?? ''
  );
  const [devGithub, setDevGithub] = React.useState(
    dev?.github_url ?? user?.github_url ?? ''
  );

  // Creator sub-profile fields
  const [creatorHeadline, setCreatorHeadline] = React.useState(
    creator?.headline ?? ''
  );
  const [creatorExperience, setCreatorExperience] = React.useState(
    creator?.launch_experience_summary ?? ''
  );
  const [creatorAvailability, setCreatorAvailability] = React.useState<
    'OPEN' | 'LIMITED' | 'BUSY' | 'NOT_AVAILABLE'
  >(
    (creator?.availability_status as
      | 'OPEN'
      | 'LIMITED'
      | 'BUSY'
      | 'NOT_AVAILABLE') ?? 'OPEN'
  );
  const [xAccount, setXAccount] = React.useState(
    user?.x_url ?? (user?.x_username ? `@${user.x_username}` : links.x ?? '')
  );
  const [telegramUrl, setTelegramUrl] = React.useState(links.telegram ?? '');
  const [discordUrl, setDiscordUrl] = React.useState(links.discord ?? '');
  const [referralCode, setReferralCode] = React.useState(initialReferralCode);

  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleAvatarUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('bucket', 'avatars');
      formData.append('file', file);
      const res = await fetch('/api/uploads/media', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? 'Failed to upload avatar.');
        return;
      }
      setAvatarUrl(json.data.publicUrl);
      toast({ title: 'Avatar uploaded', tone: 'success' });
    } catch {
      setErrorMsg('Network error uploading avatar.');
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrorMsg(null);

    try {
      const payload = {
        username: username.trim(),
        displayName: displayName.trim(),
        bio: bio.trim() || null,
        avatarUrl: avatarUrl.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        xAccount: xAccount.trim() || null,
        primaryRole,
        isDeveloper: isDeveloper || primaryRole === 'DEVELOPER',
        isCreator: isCreator || primaryRole === 'CREATOR',
        onboardingCompleted: true,
        ...(isOnboarding && !referredBy && referralCode.trim()
          ? { referralCode: referralCode.trim() }
          : {}),
        developerProfile:
          isDeveloper || primaryRole === 'DEVELOPER'
            ? {
                headline: devHeadline.trim() || null,
                skills: parseCommaList(devSkills, 20),
                techStack: parseCommaList(devStack, 20),
                experienceLevel: devExperience,
                availabilityStatus: devAvailability,
                preferredCategories: [],
                portfolioUrl: devPortfolio.trim() || null,
                githubUrl: devGithub.trim() || null,
                openToCollaborate: devAvailability !== 'NOT_AVAILABLE',
              }
            : undefined,
        creatorProfile:
          isCreator || primaryRole === 'CREATOR'
            ? {
                headline: creatorHeadline.trim() || null,
                launchExperienceSummary: creatorExperience.trim() || null,
                availabilityStatus: creatorAvailability,
                preferredCategories: [],
                openToCollaborate: creatorAvailability !== 'NOT_AVAILABLE',
                xUrl: xAccount.trim() || null,
                telegramUrl: telegramUrl.trim() || null,
                discordUrl: discordUrl.trim() || null,
              }
            : undefined,
      };

      const res = await fetch('/api/profiles/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        const fieldErrors = json.issues?.fieldErrors as
          | Record<string, string[] | undefined>
          | undefined;
        const firstFieldMsg = fieldErrors
          ? Object.values(fieldErrors).flat().find(Boolean)
          : undefined;
        setErrorMsg(firstFieldMsg ?? json.error ?? 'Could not save profile.');
        return;
      }

      toast({
        title: isOnboarding ? 'Profile ready' : 'Profile updated',
        description: 'Your PumpTek profile changes are saved.',
        tone: 'success',
      });
      if (isOnboarding) {
        router.push('/dashboard');
      }
      router.refresh();
    } catch {
      setErrorMsg('Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {isOnboarding && referredBy && (
        <div className="flex items-center gap-3 rounded-2xl border border-mint/30 bg-mint/10 px-4 py-3 text-xs text-foreground">
          <Gift size={16} className="shrink-0 text-mint" />
          <span>
            You joined via{' '}
            <strong>
              {referredBy.displayName ??
                (referredBy.username
                  ? `@${referredBy.username}`
                  : 'a PumpTek member')}
            </strong>
            &apos;s referral link (+5 XP credited to their account).
          </span>
        </div>
      )}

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
          Identity & Primary Track
        </h2>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              value: 'DEVELOPER' as const,
              title: 'Technology Developer',
              desc: 'Build software, AI tools, apps & open-source tech.',
              icon: Code2,
            },
            {
              value: 'CREATOR' as const,
              title: 'Pump.fun Creator',
              desc: 'Launch culture, community growth & token partnerships.',
              icon: Sparkles,
            },
            {
              value: 'COMMUNITY' as const,
              title: 'Community Member',
              desc: 'Explore projects, join discussions, vote & report.',
              icon: Users,
            },
          ].map((option) => {
            const active = primaryRole === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setPrimaryRole(option.value);
                  if (option.value === 'DEVELOPER') setIsDeveloper(true);
                  if (option.value === 'CREATOR') setIsCreator(true);
                }}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-mint bg-mint/10'
                    : 'border-line bg-ink/50 hover:border-slate-600'
                }`}
              >
                <option.icon
                  size={18}
                  className={active ? 'text-mint' : 'text-muted'}
                />
                <p className="mt-2.5 text-sm font-semibold text-foreground">
                  {option.title}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {option.desc}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-5 pt-1 text-xs text-muted">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isDeveloper || primaryRole === 'DEVELOPER'}
              onChange={(e) => setIsDeveloper(e.target.checked)}
              className="rounded border-line bg-ink text-mint focus:ring-mint"
            />
            List me in the Technology Developer Directory
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isCreator || primaryRole === 'CREATOR'}
              onChange={(e) => setIsCreator(e.target.checked)}
              className="rounded border-line bg-ink text-mint focus:ring-mint"
            />
            List me in the Pump.fun Creator Directory
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Username *"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. solana_builder"
            hint="3–32 characters: letters, numbers, underscores, or hyphens."
            required
          />
          <Input
            label="Display Name *"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your public name"
            required
          />
        </div>

        <Textarea
          label="Bio"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="What are you building or launching?"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Input
              label="Avatar URL"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
            />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line bg-elevated px-3 py-1.5 text-xs font-medium text-foreground hover:border-mint/50">
              <Upload size={13} className="text-mint" />
              {uploadingAvatar ? 'Uploading…' : 'Upload avatar image (max 2MB)'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
                className="sr-only"
              />
            </label>
          </div>
          <div className="space-y-4">
            <Input
              label="Website URL"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://yoursite.dev"
            />
            <Input
              label="X (Twitter) Account"
              value={xAccount}
              onChange={(e) => setXAccount(e.target.value)}
              placeholder="@handle or https://x.com/handle"
              hint="Visible across your public profile and directories."
            />
          </div>
        </div>
      </div>

      {(isDeveloper || primaryRole === 'DEVELOPER') && (
        <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
          <h2 className="text-base font-semibold text-foreground">
            Developer Profile
          </h2>
          <Input
            label="Headline"
            value={devHeadline}
            onChange={(e) => setDevHeadline(e.target.value)}
            placeholder="e.g. Full-stack TypeScript & Rust AI agent builder"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Skills (comma-separated)"
              value={devSkills}
              onChange={(e) => setDevSkills(e.target.value)}
              placeholder="AI Agents, Systems Architecture, Mobile"
            />
            <Input
              label="Tech Stack (comma-separated)"
              value={devStack}
              onChange={(e) => setDevStack(e.target.value)}
              placeholder="TypeScript, Next.js, Rust, Solana"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Experience Level"
              value={devExperience}
              onChange={(e) =>
                setDevExperience(e.target.value as typeof devExperience)
              }
            >
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="SENIOR">Senior</option>
              <option value="PRINCIPAL">Principal / Staff</option>
            </Select>
            <Select
              label="Collaboration Availability"
              value={devAvailability}
              onChange={(e) =>
                setDevAvailability(e.target.value as typeof devAvailability)
              }
            >
              <option value="OPEN">Open to partnerships</option>
              <option value="LIMITED">Limited bandwidth</option>
              <option value="BUSY">Currently focused on active build</option>
              <option value="NOT_AVAILABLE">Not available</option>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="GitHub URL"
              value={devGithub}
              onChange={(e) => setDevGithub(e.target.value)}
              placeholder="https://github.com/username"
            />
            <Input
              label="Portfolio URL"
              value={devPortfolio}
              onChange={(e) => setDevPortfolio(e.target.value)}
              placeholder="https://portfolio.dev"
            />
          </div>
        </div>
      )}

      {(isCreator || primaryRole === 'CREATOR') && (
        <div className="rounded-2xl border border-line bg-panel p-6 space-y-4">
          <h2 className="text-base font-semibold text-foreground">
            Pump.fun Creator Profile
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Creator Headline"
              value={creatorHeadline}
              onChange={(e) => setCreatorHeadline(e.target.value)}
              placeholder="e.g. Community strategist & Web3 launch partner"
            />
            <Select
              label="Partnership Availability"
              value={creatorAvailability}
              onChange={(e) =>
                setCreatorAvailability(
                  e.target.value as typeof creatorAvailability
                )
              }
            >
              <option value="OPEN">Open to collaborations</option>
              <option value="LIMITED">Selective partnerships</option>
              <option value="BUSY">Focused on active launch</option>
              <option value="NOT_AVAILABLE">Not available</option>
            </Select>
          </div>
          <Textarea
            label="Launch & Community Experience"
            rows={3}
            value={creatorExperience}
            onChange={(e) => setCreatorExperience(e.target.value)}
            placeholder="Describe your community-building track record and what tech projects you partner with."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Telegram URL"
              value={telegramUrl}
              onChange={(e) => setTelegramUrl(e.target.value)}
              placeholder="https://t.me/channel"
            />
            <Input
              label="Discord Invite URL"
              value={discordUrl}
              onChange={(e) => setDiscordUrl(e.target.value)}
              placeholder="https://discord.gg/..."
            />
          </div>
        </div>
      )}

      {isOnboarding && !referredBy && (
        <div className="rounded-2xl border border-line bg-panel p-6 space-y-3">
          <h2 className="text-base font-semibold text-foreground">
            Referral Code (Optional)
          </h2>
          <Input
            label="Were you invited by a PumpTek builder or creator?"
            value={referralCode}
            onChange={(e) => setReferralCode(e.target.value)}
            placeholder="e.g. pt-a1b2c3d4 or referrer username"
            hint="If someone invited you, enter their code before completing onboarding so they earn +5 XP."
          />
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Button type="submit" variant="primary" size="lg" loading={saving}>
          {isOnboarding ? 'Complete Setup' : 'Save Profile Changes'}
        </Button>
      </div>
    </form>
  );
}
