import Link from 'next/link';
import { headers, cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ArrowLeft, BarChart3 } from 'lucide-react';
import { getAnalyticsData, getApplications, getGlobalSettings } from '@/lib/go-client';
import { AdminDashboardAnalytics } from '@/components/admin-dashboard-analytics';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  if (userRole !== 'super_admin') {
    redirect('/admin');
  }

  const [analyticsData, settingsResult] = await Promise.all([
    getAnalyticsData(),
    getGlobalSettings(),
  ]);

  const cookieStore = await cookies();
  const adminChapter =
    cookieStore.get('admin_chapter')?.value || settingsResult.settings?.activeChapter || '3.0';

  const appsResult = await getApplications({ fetchAll: true, chapter: adminChapter });
  const applications = 'applications' in appsResult ? appsResult.applications || [] : [];

  if ('error' in analyticsData) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#669DF6] mb-2">
              <BarChart3 className="h-3 w-3" />
              Analytics Studio
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Hiring Analytics
            </h1>
            <p className="text-xs sm:text-sm text-white/45 mt-1">
              Statistical breakdowns, funnels, and evaluation intelligence.
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] px-3.5 text-xs text-white/80 hover:bg-white/[0.06]"
          >
            <Link href="/admin">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              Command Center
            </Link>
          </Button>
        </div>

        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5">
          <h2 className="text-sm font-semibold text-rose-300">Error Loading Analytics</h2>
          <p className="text-rose-200/80 text-xs mt-1">
            {analyticsData.error || 'Could not load analytics data.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#669DF6] mb-2">
            <BarChart3 className="h-3 w-3" />
            Analytics Studio · Chapter {adminChapter}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Hiring Analytics
          </h1>
          <p className="text-xs sm:text-sm text-white/45 mt-1">
            Real-time funnel conversions, domain demand, evaluations, and submission trends.
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] px-3.5 text-xs text-white/85 hover:bg-white/[0.06] hover:text-white shrink-0"
        >
          <Link href="/admin">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            Command Center
          </Link>
        </Button>
      </div>

      <AdminDashboardAnalytics
        data={analyticsData.analytics as any}
        applications={applications}
      />
    </div>
  );
}
