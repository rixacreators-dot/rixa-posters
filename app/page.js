import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth-guards';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    if (user.mustChangePassword) {
      redirect('/change-password');
    }
    redirect(user.role === 'ADMIN' ? '/admin' : '/dashboard');
  }
  redirect('/login');
}
