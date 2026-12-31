import { getAllUsers, assignUserRole, disableUser } from '@/lib/user-service';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { MLSCLogo } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Shield, Users as UsersIcon } from 'lucide-react';
import Link from 'next/link';
import { ROLES, ROLE_LABELS, type Role } from '@/lib/roles';
import { UsersTable } from './users-table';

// Make this page dynamic to prevent build-time Firestore access errors
export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  // Only super_admin can manage users
  if (userRole !== ROLES.SUPER_ADMIN) {
    redirect('/admin');
  }

  const { users, error } = await getAllUsers();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            User Management
          </h1>
          <p className="text-xs text-white/45 mt-1">
            Manage registered users, profiles, roles, and access control.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="gap-1.5 px-3 py-1 bg-[#0B0B0D] border-white/[0.08] rounded-full font-semibold text-xs text-white/80">
            <UsersIcon className="h-3.5 w-3.5 text-[#4285F4]" />
            <span>{users.length} users</span>
          </Badge>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
        <div className="p-5 border-b border-white/[0.06]">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Shield className="h-4 w-4 text-[#4285F4]" />
            Registered Users & RBAC
          </h2>
          <p className="text-xs text-white/45 mt-1">
            Click any user to view their full profile and event history. Role changes take effect immediately.
          </p>
        </div>
        <div className="p-5">
          <UsersTable users={users} />
        </div>
      </div>
    </div>
  );
}
