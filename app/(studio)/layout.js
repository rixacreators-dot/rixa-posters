import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth-guards';
import StudioShell from '@/components/StudioShell';

export default async function StudioLayout({ children }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  if (user.mustChangePassword) {
    redirect('/change-password');
  }

  return <StudioShell user={user}>{children}</StudioShell>;
}
