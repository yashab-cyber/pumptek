import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/security/auth';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = {
  title: 'Join PumpTek',
};

export default async function RegisterPage() {
  const { actor } = await getCurrentActor();
  if (actor) {
    redirect('/dashboard');
  }

  return (
    <div className="mx-auto grid min-h-[75vh] max-w-7xl place-items-center px-4 py-12">
      <AuthForm mode="register" redirectTo="/onboarding" />
    </div>
  );
}
