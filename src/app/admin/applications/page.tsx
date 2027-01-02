import { getApplications } from "@/lib/go-client";
import { Suspense } from "react";
import { ApplicationsTable } from "@/components/applications-table";
import { AdminFilters } from "@/components/admin-filters";
import { PaginationComponent } from "@/components/pagination";
import { ApplicationsTableSkeleton } from "@/components/applications-table-skeleton";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function ApplicationsPage({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const resolvedSearchParams = await searchParams;
  const headersList = await headers();
  const rawDomain = headersList.get('X-Panel-Domain') || undefined;
  const userRole = headersList.get('X-User-Role');
  const panelDomain = userRole === 'common_panel' || userRole === 'view_only' ? undefined : rawDomain;

  if (!userRole) {
    redirect('/login');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Manage Applications
          </h1>
          <p className="text-xs text-white/45 mt-1">Review applications and toggle hiring statuses.</p>
        </div>
        {(userRole === 'admin' || userRole === 'super_admin') && (
          <div className="flex items-center gap-2 flex-wrap">
            <a 
              href="/admin/internal-registration" 
              className="flex items-center gap-1.5 px-3.5 h-9 bg-[#4285F4]/15 border border-[#4285F4]/30 text-[#7AB0FF] rounded-xl font-semibold text-xs hover:bg-[#4285F4]/25 hover:text-white transition-colors"
            >
              + Register Applicant
            </a>
            <a 
              href="/admin/applications/recommended" 
              className="flex items-center gap-1.5 px-3.5 h-9 bg-amber-500/10 border border-amber-500/25 text-amber-300 rounded-xl font-semibold text-xs hover:bg-amber-500/20 transition-colors"
            >
              ★ Recommended Finalists
            </a>
          </div>
        )}
      </div>

      <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-2xl p-0 overflow-hidden">
        <Suspense key={JSON.stringify(resolvedSearchParams)} fallback={<ApplicationsDashboardSkeleton panelDomain={panelDomain} />}>
          <ApplicationsDashboard panelDomain={panelDomain} userRole={userRole} searchParams={resolvedSearchParams} />
        </Suspense>
      </div>
    </div>
  );
}

function ApplicationsDashboardSkeleton({ panelDomain }: { panelDomain?: string }) {
  const domainLabels: Record<string, string> = {
    gen_ai: "Generative AI",
    ds_ml: "Data Science & ML",
    azure: "Azure Cloud",
    web_app: "Web & App Development",
    event_management: "Event Management",
    public_relations: "Public Relations",
    media_marketing: "Media Marketing",
    creativity: "Creativity",
  };
  const description = panelDomain
    ? `Loading applications for ${domainLabels[panelDomain]}...`
    : `Loading applications...`;

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-[1600px] mx-auto animate-pulse">
      <p className="sr-only">{description}</p>
      {/* KPI strip skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-white/[0.08] bg-black/30 p-3 space-y-2"
          >
            <div className="flex items-center justify-between">
              <div className="h-2.5 w-14 rounded bg-white/[0.06]" />
              <div className="h-3.5 w-3.5 rounded-full bg-white/[0.06]" />
            </div>
            <div className="h-7 w-12 rounded-lg bg-white/[0.08]" />
          </div>
        ))}
      </div>

      {/* Filter toolbar skeleton */}
      <div className="rounded-2xl border border-white/[0.08] bg-black/40 p-4 md:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="h-10 flex-1 rounded-xl bg-white/[0.05]" />
          <div className="flex gap-2">
            <div className="h-10 w-28 rounded-xl bg-white/[0.05]" />
            <div className="h-10 w-28 rounded-xl bg-white/[0.05]" />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-9 rounded-xl bg-white/[0.04]" />
          ))}
        </div>
      </div>

      <ApplicationsTableSkeleton />
    </div>
  );
}

async function ApplicationsDashboard({
  panelDomain,
  userRole,
  searchParams
}: {
  panelDomain?: string;
  userRole: string | null;
  searchParams: { [key: string]: string | string[] | undefined };
}) {
  // ... (keep logic same)
  const search = typeof searchParams.search === 'string' ? searchParams.search : undefined;
  const searchBy = typeof searchParams.searchBy === 'string' ? searchParams.searchBy : 'all';
  const searchMode = typeof searchParams.searchMode === 'string' ? searchParams.searchMode : 'semi';
  const selectionFilter = typeof searchParams.selectionFilter === 'string' ? searchParams.selectionFilter : undefined;
  const status = typeof searchParams.status === 'string' ? searchParams.status : undefined;
  const year = typeof searchParams.year === 'string' ? searchParams.year : undefined;
  const branch = typeof searchParams.branch === 'string' ? searchParams.branch : undefined;
  const domain = typeof searchParams.domain === 'string' ? searchParams.domain : undefined;
  const sortByPerformance = typeof searchParams.sortByPerformance === 'string' ? searchParams.sortByPerformance : undefined;
  const sortByRecommended = typeof searchParams.sortByRecommended === 'string' ? searchParams.sortByRecommended : undefined;
  const page = typeof searchParams.page === 'string' ? searchParams.page : '1';
  const lastVisibleId = typeof searchParams.lastVisibleId === 'string' ? searchParams.lastVisibleId : undefined;
  const attendedOnly = typeof searchParams.attendedOnly === 'string' ? searchParams.attendedOnly === 'true' : undefined;

  const { applications, hasNextPage, currentPage, filterCounts, totalApplications, disabled } = await getApplications({
    panelDomain,
    search,
    searchBy,
    searchMode,
    selectionFilter,
    status,
    year,
    branch,
    domain,
    sortByPerformance,
    sortByRecommended,
    page,
    lastVisibleId,
    attendedOnly,
  }) as any;

  if (disabled) {
    return (
      <div className="p-10 sm:p-14 text-center space-y-4">
        <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
          Firestore Read Saver Active
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">
          Applications loading is paused
        </h2>
        <p className="text-xs sm:text-sm text-white/50 max-w-md mx-auto leading-relaxed">
          Since hiring is completed, loading applications across chapters is disabled globally to save your 50k/day Firestore free-tier reads. Your records remain safely stored and untouched.
        </p>
        {(userRole === 'super_admin' || userRole === 'admin') && (
          <div className="pt-2">
            <a
              href="/admin/hiring-settings"
              className="inline-flex items-center gap-2 rounded-xl bg-[#4285F4] hover:bg-blue-500 px-4 py-2 text-xs font-semibold text-white transition-colors"
            >
              Manage in Global Settings
            </a>
          </div>
        )}
      </div>
    );
  }

  const filterData = {
    statuses: ['Received', 'Invited to Interview', 'Interviewed', 'Interview Done', 'Thank You For Attending', 'Hired', 'Rejected'],
    years: ["2nd", "3rd"],
    branches: ["AIML", "CAI", "CSE", "CST", "ECE", "Others"],
    domains: ['gen_ai', 'ds_ml', 'azure', 'web_app', 'event_management', 'public_relations', 'media_marketing', 'creativity']
  };

  const domainLabels: Record<string, string> = {
    gen_ai: "Generative AI",
    ds_ml: "Data Science & ML",
    azure: "Azure Cloud",
    web_app: "Web & App Development",
    event_management: "Event Management",
    public_relations: "Public Relations",
    media_marketing: "Media Marketing",
    creativity: "Creativity",
  };

  const description = panelDomain
    ? `Hiring for the ${domainLabels[panelDomain]} domain.`
    : `View and manage all submitted applications.`;

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-[1600px] mx-auto">
      <AdminFilters
        userRole={userRole}
        panelDomain={panelDomain}
        filterData={filterData}
        filterCounts={filterCounts}
        totalApplications={totalApplications}
        currentFilters={{ 
          status, 
          year, 
          branch, 
          domain, 
          search, 
          searchBy, 
          searchMode,
          selectionFilter,
          sortByPerformance, 
          sortByRecommended, 
          attendedOnly: searchParams.attendedOnly as string 
        }}
      />
      <Suspense fallback={<ApplicationsTableSkeleton />}>
        <div className="overflow-hidden border border-white/[0.06] rounded-xl">
          <ApplicationsTable applications={applications} domainLabels={domainLabels} userRole={userRole} />
        </div>
      </Suspense>
      <PaginationComponent
        hasNextPage={hasNextPage || false}
        currentPage={currentPage || 1}
        applications={applications}
      />
    </div>
  );
}
