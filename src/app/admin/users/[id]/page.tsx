import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getAdminUserProfile } from '@/lib/go-client/admin-hub';
import { UserProfileClient } from '@/components/admin/user-profile-client';

export const dynamic = 'force-dynamic';

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role') || '';

  if (userRole !== 'super_admin' && userRole !== 'admin' && userRole !== 'event_admin') {
    redirect('/admin');
  }

  const data = await getAdminUserProfile(id);

  if (!data.found || !data.user) {
    notFound();
  }

  return <UserProfileClient data={data} viewerRole={userRole} />;
}
