import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth-guards';
import LoginClient from './LoginClient';

export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }) {
  const user = await getCurrentUser();
  if (user) {
    if (user.mustChangePassword) {
      redirect('/change-password');
    }
    redirect(user.role === 'ADMIN' ? '/admin' : '/dashboard');
  }

  const params = await searchParams;
  const errorCode = typeof params?.error === 'string' ? params.error : '';
  const callbackUrl =
    typeof params?.callbackUrl === 'string' && params.callbackUrl.startsWith('/')
      ? params.callbackUrl
      : '/dashboard';

  return <LoginClient errorCode={errorCode} callbackUrl={callbackUrl} />;
}
