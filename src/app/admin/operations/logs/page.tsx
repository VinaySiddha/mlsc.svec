import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ROLES } from '@/lib/roles';
import { UnifiedLogsClient } from '@/components/admin/unified-logs-client';

export const dynamic = 'force-dynamic';

export default async function UnifiedLogsPage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  if (userRole !== ROLES.SUPER_ADMIN && userRole !== 'admin') {
    redirect('/admin');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          UNIFIED <span className="text-[#4285F4]">LOGS</span>
        </h1>
        <p className="text-white/45 text-xs mt-1">
          Every system log, error, auth event, bug report, email, payment, and operational submission classified in one place.
        </p>
      </div>
      <UnifiedLogsClient />
    </div>
  );
}
