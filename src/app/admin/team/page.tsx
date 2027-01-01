
import { getAllTeamMembersWithCategory } from "@/lib/go-client";
import { TeamMembersTable } from "@/components/team-members-table";
import { TeamBulkImportDialog } from "@/components/admin/team-bulk-import-dialog";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

// Make this page dynamic to prevent build-time Firestore access errors
export const dynamic = 'force-dynamic';

export default async function TeamManagementPage() {
    const headersList = await headers();
    const userRole = headersList.get('X-User-Role');

    if (userRole !== 'super_admin') {
        redirect('/admin');
    }

    const cookieStore = await cookies();
    const activeChapter = cookieStore.get('admin_chapter')?.value || '4.0';

    const { members, error } = await getAllTeamMembersWithCategory();

    if (error || !members) {
        return <div>Error loading team members: {error || "Unknown error"}</div>
    }

    const hasPending = members.some(m => m.status === 'pending');
    const hasActive = members.some(m => m.status === 'active');

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                        Manage Team
                    </h1>
                    <p className="text-xs text-white/45 mt-1">Create, update, and manage all core team members.</p>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                    <Button asChild variant="outline" className="h-9 rounded-xl px-4 bg-[#0B0B0D] border-white/10 text-xs font-semibold text-white/80 hover:bg-white/[0.06]">
                        <Link href="/admin/team/categories">
                            Categories
                        </Link>
                    </Button>
                    <TeamBulkImportDialog defaultChapter={activeChapter} />
                    <Button asChild className="h-9 rounded-xl px-4 bg-[#4285F4] text-xs font-semibold text-white hover:bg-[#3367D6]">
                        <Link href="/admin/team/new">
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Add Member
                        </Link>
                    </Button>
                </div>
            </div>

            <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-2xl p-4 sm:p-6">
                <TeamMembersTable members={members} hasPending={hasPending} hasActive={hasActive} />
            </div>
        </div>
    );
}
