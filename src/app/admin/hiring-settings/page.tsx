import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ChapterSettingsManager } from '@/components/chapter-settings-manager';
import { FinalizeCycleDialog } from '@/components/finalize-cycle-dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ROLES } from '@/lib/roles';

export const dynamic = 'force-dynamic';

export default async function HiringSettingsPage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  if (userRole !== ROLES.SUPER_ADMIN) {
    redirect('/admin/applications');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Hiring <span className="text-[#4285F4]">Settings</span>
        </h1>
        <p className="text-white/45 text-xs mt-1">
          Manage chapter configs, toggle hiring & finalize cycles
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <ChapterSettingsManager />
        </div>
        <div>
          <Card className="bg-[#0B0B0D] border border-white/[0.08] rounded-2xl shadow-sm">
            <CardHeader className="p-6 border-b border-white/[0.06]">
              <CardTitle className="text-sm font-bold text-white uppercase tracking-widest">
                Finalize Current Cycle
              </CardTitle>
              <CardDescription className="text-xs text-white/45">
                Archive all active applications and invite recommended candidates to join the team database.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <FinalizeCycleDialog />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
