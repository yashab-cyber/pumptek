'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Github, Gift, Lock, Mail, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { ReferrerPreview } from '@/lib/services/referrals.service';
import { normalizeReferralCode } from '@/lib/validation/referrals';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

function syncReferralCookie(code: string | null) {
  if (typeof document === 'undefined') return;
  if (code) {
    document.cookie = `pumptek_ref=${encodeURIComponent(code)}; path=/; max-age=${
      60 * 60 * 24 * 30
    }; SameSite=Lax`;
  } else {
    document.cookie = 'pumptek_ref=; path=/; max-age=0; SameSite=Lax';
  }
}

export function AuthForm({
  mode,
  redirectTo = '/dashboard',
  initialError,
  initialReferralCode = '',
  initialReferrer = null,
}: {
  mode: 'login' | 'register';
  redirectTo?: string;
  initialError?: string;
  initialReferralCode?: string;
  initialReferrer?: ReferrerPreview | null;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [authMethod, setAuthMethod] = React.useState<'password' | 'magic'>(
    'password'
  );
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [referralInput, setReferralInput] = React.useState(initialReferralCode);
  const [referrerPreview, setReferrerPreview] =
    React.useState<ReferrerPreview | null>(initialReferrer);
  const [lookupStatus, setLookupStatus] = React.useState<
    'idle' | 'checking' | 'valid' | 'not_found'
  >(initialReferrer ? 'valid' : 'idle');
  const [loading, setLoading] = React.useState(false);
  const [oauthLoading, setOauthLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(
    initialError ?? null
  );
  const [infoMsg, setInfoMsg] = React.useState<string | null>(null);

  function handleReferralInputChange(nextValue: string) {
    setReferralInput(nextValue);
    const clean = normalizeReferralCode(nextValue);
    if (!nextValue.trim()) {
      setReferrerPreview(null);
      setLookupStatus('idle');
      return;
    }
    if (!clean) {
      setReferrerPreview(null);
      setLookupStatus('not_found');
      return;
    }
    if (
      referrerPreview &&
      (referrerPreview.referralCode.toLowerCase() === clean ||
        referrerPreview.username?.toLowerCase() === clean)
    ) {
      syncReferralCookie(clean);
      setLookupStatus('valid');
      return;
    }
    setLookupStatus('checking');
  }

  React.useEffect(() => {
    const clean = normalizeReferralCode(referralInput);
    if (!clean) return;

    if (
      referrerPreview &&
      (referrerPreview.referralCode.toLowerCase() === clean ||
        referrerPreview.username?.toLowerCase() === clean)
    ) {
      syncReferralCookie(clean);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/referrals/lookup?code=${encodeURIComponent(clean)}`
        );
        if (cancelled) return;
        const json = await res.json();
        if (res.ok && json.data?.valid && json.data?.referrer) {
          setReferrerPreview(json.data.referrer as ReferrerPreview);
          setLookupStatus('valid');
          syncReferralCookie(clean);
        } else {
          setReferrerPreview(null);
          setLookupStatus('not_found');
        }
      } catch {
        if (!cancelled) {
          setLookupStatus('idle');
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [referralInput, referrerPreview]);

  function getCallbackUrl(targetPath: string): string {
    const origin = window.location.origin;
    const cleanRef = normalizeReferralCode(referralInput);
    const params = new URLSearchParams({ redirectTo: targetPath });
    if (cleanRef) {
      params.set('ref', cleanRef);
    }
    return `${origin}/auth/callback?${params.toString()}`;
  }

  async function handleGitHubSignIn() {
    setErrorMsg(null);
    setInfoMsg(null);
    setOauthLoading(true);
    try {
      const cleanRef = normalizeReferralCode(referralInput);
      syncReferralCookie(cleanRef);
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo: getCallbackUrl(redirectTo),
        },
      });
      if (error) {
        setErrorMsg(error.message);
        setOauthLoading(false);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'GitHub sign-in failed.'
      );
      setOauthLoading(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!email.trim()) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    const cleanRef = normalizeReferralCode(referralInput);
    if (referralInput.trim() && !cleanRef) {
      setErrorMsg(
        'Referral code must be 3–32 characters using letters, numbers, _ or -.'
      );
      return;
    }
    if (cleanRef) {
      syncReferralCookie(cleanRef);
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (authMethod === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: getCallbackUrl(redirectTo),
            ...(cleanRef
              ? { data: { pending_referral_code: cleanRef } }
              : {}),
          },
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setInfoMsg(
          'Magic sign-in link sent! Check your email inbox to finish signing in.'
        );
        toast({
          title: 'Sign-in link sent',
          description: 'Check your email inbox to complete authentication.',
          tone: 'success',
        });
        return;
      }

      if (password.length < 8) {
        setErrorMsg('Password must be at least 8 characters long.');
        return;
      }

      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: getCallbackUrl('/onboarding'),
            ...(cleanRef
              ? { data: { pending_referral_code: cleanRef } }
              : {}),
          },
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.session) {
          if (cleanRef) {
            await fetch('/api/referrals/claim', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code: cleanRef }),
            }).catch(() => null);
          }
          toast({
            title: 'Account created',
            description: 'Complete your PumpTek profile to get started.',
            tone: 'success',
          });
          router.push('/onboarding');
          router.refresh();
          return;
        }
        setInfoMsg(
          'Account created! Please check your email to confirm your address before signing in.'
        );
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      toast({
        title: 'Welcome back',
        description: 'Signed in via Supabase Auth.',
        tone: 'success',
      });
      router.push(
        (redirectTo.startsWith('/') ? redirectTo : '/dashboard') as '/'
      );
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Authentication request failed.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-3xl border border-line bg-panel p-7 shadow-card sm:p-8">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-mint/10 text-mint border border-mint/20">
          <Sparkles size={20} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">
            {mode === 'login' ? 'Sign in to PumpTek' : 'Create your PumpTek account'}
          </h1>
          <p className="text-xs text-muted">
            Build technology. Launch culture.
          </p>
        </div>
      </div>

      {referrerPreview && (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-mint/35 bg-mint/10 px-3.5 py-2.5 text-xs">
          <Gift size={16} className="mt-0.5 shrink-0 text-mint" />
          <div>
            <p className="font-semibold text-foreground">
              Invited by{' '}
              {referrerPreview.displayName ??
                (referrerPreview.username
                  ? `@${referrerPreview.username}`
                  : 'PumpTek Member')}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {referrerPreview.username
                ? `@${referrerPreview.username} earns +5 XP when your new verified account joins.`
                : 'Your referrer earns +5 XP when your new verified account joins.'}
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-mint/40 bg-mint/10 px-3.5 py-2.5 text-xs text-mint"
        >
          {infoMsg}
        </div>
      )}

      <div className="mt-6">
        <Button
          type="button"
          variant="outline"
          size="lg"
          loading={oauthLoading}
          onClick={handleGitHubSignIn}
          className="w-full justify-center bg-white/5 hover:bg-white/10"
        >
          <Github size={18} />
          Continue with GitHub
        </Button>
      </div>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[11px] uppercase tracking-wider text-muted">
          Or continue with email
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-ink p-1">
        <button
          type="button"
          onClick={() => setAuthMethod('password')}
          className={`rounded-lg py-1.5 text-xs font-medium transition ${
            authMethod === 'password'
              ? 'bg-elevated text-foreground'
              : 'text-muted hover:text-foreground'
          }`}
        >
          Email & Password
        </button>
        <button
          type="button"
          onClick={() => setAuthMethod('magic')}
          className={`rounded-lg py-1.5 text-xs font-medium transition ${
            authMethod === 'magic'
              ? 'bg-elevated text-foreground'
              : 'text-muted hover:text-foreground'
          }`}
        >
          Magic Link
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="builder@example.com"
          autoComplete="email"
          required
        />

        {authMethod === 'password' && (
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            autoComplete={
              mode === 'login' ? 'current-password' : 'new-password'
            }
            required
          />
        )}

        {mode === 'register' && (
          <div className="space-y-1">
            <Input
              label="Referral code (optional)"
              type="text"
              value={referralInput}
              onChange={(e) => handleReferralInputChange(e.target.value)}
              placeholder="e.g. pt-a1b2c3d4 or username"
              hint={
                lookupStatus === 'checking'
                  ? 'Checking referral code...'
                  : lookupStatus === 'not_found'
                    ? 'Referral code not found — double-check or leave blank.'
                    : lookupStatus === 'valid' && referrerPreview
                      ? `Referrer verified (+5 XP on verified signup).`
                      : 'Optional code from an existing PumpTek member.'
              }
            />
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          className="w-full"
        >
          {authMethod === 'magic' ? (
            <>
              <Mail size={16} />
              Send magic sign-in link
            </>
          ) : mode === 'login' ? (
            <>
              <Lock size={16} />
              Sign in
            </>
          ) : (
            <>
              <Lock size={16} />
              Create account
            </>
          )}
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-muted">
        {mode === 'login' ? (
          <>
            New to PumpTek?{' '}
            <Link
              href={
                (referralInput.trim()
                  ? `/register?ref=${encodeURIComponent(referralInput.trim())}`
                  : '/register') as '/'
              }
              className="font-semibold text-mint hover:underline"
            >
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-mint hover:underline">
              Sign in
            </Link>
          </>
        )}
      </p>

      <p className="mt-4 border-t border-line/60 pt-4 text-[11px] leading-5 text-muted">
        Non-custodial platform: PumpTek never requests wallet private keys or
        recovery seed phrases. By continuing, you agree to our{' '}
        <Link href="/terms" className="text-foreground underline hover:text-mint">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="text-foreground underline hover:text-mint">
          Privacy Policy
        </Link>
        . Need assistance? Visit the{' '}
        <Link href="/help" className="text-mint hover:underline">
          Help Center
        </Link>
        .
      </p>
    </div>
  );
}
