import { redirect } from 'next/navigation';

export default function AdminSchoolsRedirect() {
  redirect('/admin/settings');
}
