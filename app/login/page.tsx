import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = {
  title: 'Sign in',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}) {
  const { actor } = await getCurrentActor();
  const params = await searchParams;

  if (actor) {
    redirect('/dashboard');
  }

  return (
    <div className="mx-auto grid min-h-[75vh] max-w-7xl place-items-center px-4 py-12">
      <AuthForm
        mode="login"
        redirectTo={params.redirectTo}
        initialError={params.error}
      />
    </div>
  );
}
