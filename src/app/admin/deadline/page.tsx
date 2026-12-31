import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DeadlineSetter } from '@/components/deadline-setter';
import { ROLES } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export default async function DeadlinePage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  if (userRole !== ROLES.SUPER_ADMIN) {
    redirect('/admin/applications');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Application <span className="text-[#EA4335]">Deadline</span>
        </h1>
        <p className="text-white/45 text-xs mt-1">
          Set the application deadline shown on the public website
        </p>
      </div>

      <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-2xl p-6 shadow-sm max-w-3xl">
        <DeadlineSetter />
      </div>
    </div>
  );
}
