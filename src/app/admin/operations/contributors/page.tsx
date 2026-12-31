import { OperationsCenter } from "@/components/admin/operations-center";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ROLES } from "@/lib/roles";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

export default async function ContributorsPage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  // Restrict to superadmin
  if (userRole !== ROLES.SUPER_ADMIN) {
    redirect('/admin');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
          OPERATIONS <span className="text-[#4285F4]">CENTER</span>
        </h1>
        <p className="text-white/45 text-xs mt-1">
          Real-time system actions, logging and error monitoring
        </p>
      </div>
      <Suspense fallback={
        <div className="flex flex-col items-center justify-center py-12 text-white/45">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#4285F4] mb-3" />
          <p className="text-xs font-bold uppercase tracking-wider">Loading Contributor Requests...</p>
        </div>
      }>
        <OperationsCenter mode="contributors" />
      </Suspense>
    </div>
  );
}
