'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Github, Mail, Lock, Sparkles } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';

export function AuthForm({
  mode,
  redirectTo = '/dashboard',
  initialError,
}: {
  mode: 'login' | 'register';
  redirectTo?: string;
  initialError?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [authMethod, setAuthMethod] = React.useState<'password' | 'magic'>(
    'password'
  );
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [oauthLoading, setOauthLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(
    initialError ?? null
  );
  const [infoMsg, setInfoMsg] = React.useState<string | null>(null);

  async function handleGitHubSignIn() {
    setErrorMsg(null);
    setInfoMsg(null);
    setOauthLoading(true);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo: `${origin}/auth/callback?redirectTo=${encodeURIComponent(
            redirectTo
          )}`,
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

    setLoading(true);
    try {
      const supabase = createClient();
      const origin = window.location.origin;

      if (authMethod === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            emailRedirectTo: `${origin}/auth/callback?redirectTo=${encodeURIComponent(
              redirectTo
            )}`,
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
            emailRedirectTo: `${origin}/auth/callback?redirectTo=/onboarding`,
          },
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        if (data.session) {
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
            <Link href="/register" className="font-semibold text-mint hover:underline">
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
