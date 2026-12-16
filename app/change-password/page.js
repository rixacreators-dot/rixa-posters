import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth-guards';
import ChangePasswordClient from './ChangePasswordClient';

export const dynamic = 'force-dynamic';

export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  return <ChangePasswordClient user={JSON.parse(JSON.stringify(user))} />;
}
