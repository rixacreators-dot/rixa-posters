import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth-guards';

export default async function AdminLayout({ children }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  if (user.mustChangePassword) {
    redirect('/change-password');
  }
  if (user.role !== 'ADMIN') {
    redirect('/dashboard');
  }

  return <>{children}</>;
}
