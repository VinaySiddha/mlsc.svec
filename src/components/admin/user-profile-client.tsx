'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Mail,
  Phone,
  Hash,
  GraduationCap,
  Shield,
  TrendingUp,
  UserCheck,
  Clock,
  ExternalLink,
  Copy,
  Loader2,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { assignUserRole, disableUser } from '@/lib/user-service';
import { ROLES, ROLE_LABELS, type Role } from '@/lib/roles';
import type { AdminUserDetailResult } from '@/app/actions/admin-hub-actions';
import { cn } from '@/lib/utils';
import { BentoPagination, usePagination } from '@/components/ui/bento-pagination';

interface UserProfileClientProps {
  data: AdminUserDetailResult;
  viewerRole: string;
}

const DOMAIN_OPTIONS = [
  { value: 'gen_ai', label: 'Generative AI' },
  { value: 'ds_ml', label: 'Data Science & ML' },
  { value: 'azure', label: 'Azure Cloud' },
  { value: 'web_app', label: 'Web & App Dev' },
  { value: 'event_management', label: 'Event Management' },
  { value: 'public_relations', label: 'Public Relations' },
  { value: 'media_marketing', label: 'Media & Marketing' },
  { value: 'creativity', label: 'Creativity' },
];

function safeFormat(raw?: string, pattern = 'PPP') {
  if (!raw) return '—';
  try {
    return format(new Date(raw), pattern);
  } catch {
    return '—';
  }
}

export function UserProfileClient({ data, viewerRole }: UserProfileClientProps) {
  const { toast } = useToast();
  const [user, setUser] = useState(data.user!);
  const [savingRole, setSavingRole] = useState(false);
  const [savingDisabled, setSavingDisabled] = useState(false);

  const canManageRoles = viewerRole === ROLES.SUPER_ADMIN && !data.isGuest;
  const historyPagination = usePagination(data.eventHistory, 8);
  const totalRegistered = data.eventHistory.length;
  const totalAttended = data.eventHistory.filter((e) => e.checkedIn).length;
  const attendanceRate =
    totalRegistered > 0 ? Math.round((totalAttended / totalRegistered) * 100) : 0;

  const initials = (user.displayName || user.email || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const copyValue = (label: string, val: string) => {
    navigator.clipboard
      .writeText(val)
      .then(() => toast({ title: `${label} Copied`, description: val }))
      .catch(() => toast({ variant: 'destructive', title: 'Copy Failed' }));
  };

  const handleRoleUpdate = async (newRole: Role) => {
    setSavingRole(true);
    const domain = newRole === 'panel' ? user.domain || 'gen_ai' : null;
    const res = await assignUserRole(user.uid, newRole, domain);
    if (res.success) {
      setUser((prev) => ({ ...prev, role: newRole, domain }));
      toast({
        title: 'Role Updated',
        description: `Role changed to ${ROLE_LABELS[newRole]}.`,
      });
    } else {
      toast({ variant: 'destructive', title: 'Error', description: res.error });
    }
    setSavingRole(false);
  };

  const handleDomainUpdate = async (newDomain: string) => {
    setSavingRole(true);
    const res = await assignUserRole(user.uid, user.role as Role, newDomain);
    if (res.success) {
      setUser((prev) => ({ ...prev, domain: newDomain }));
      toast({ title: 'Domain Updated' });
    } else {
      toast({ variant: 'destructive', title: 'Error', description: res.error });
    }
    setSavingRole(false);
  };

  const handleToggleDisabled = async (checked: boolean) => {
    setSavingDisabled(true);
    const res = await disableUser(user.uid, checked);
    if (res.success) {
      setUser((prev) => ({ ...prev, disabled: checked }));
      toast({
        title: checked ? 'Account Disabled' : 'Account Enabled',
      });
    } else {
      toast({ variant: 'destructive', title: 'Error', description: res.error });
    }
    setSavingDisabled(false);
  };

  const roleLabel =
    ROLE_LABELS[user.role as Role] || (data.isGuest ? 'Guest Registrant' : user.role);

  return (
    <div className="space-y-6">
      {/* Header Bento Card */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link
            href={viewerRole === ROLES.SUPER_ADMIN ? '/admin/users' : '/admin/events/registrations'}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-white/45 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {viewerRole === ROLES.SUPER_ADMIN ? 'Back to Users' : 'Back to Registrations'}
          </Link>
          {data.isGuest && (
            <Badge variant="outline" className="rounded-full border-amber-500/30 bg-amber-500/10 text-[10px] font-semibold uppercase text-amber-300">
              Guest Registrant
            </Badge>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar className="h-16 w-16 rounded-2xl border border-white/10">
              {user.photoURL && <AvatarImage src={user.photoURL} alt={user.displayName} />}
              <AvatarFallback className="rounded-2xl bg-[#4285F4]/15 text-lg font-bold text-[#7AB0FF]">
                {initials}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
                  {user.displayName}
                </h1>
                <Badge
                  variant="outline"
                  className="rounded-full border-[#4285F4]/30 bg-[#4285F4]/10 text-[10px] font-semibold uppercase tracking-wider text-[#7AB0FF]"
                >
                  {roleLabel}
                </Badge>
                {user.disabled && (
                  <Badge variant="outline" className="rounded-full border-rose-500/30 bg-rose-500/15 text-[10px] font-semibold uppercase text-rose-300">
                    Disabled
                  </Badge>
                )}
              </div>
              <p className="text-xs text-white/50 truncate">
                {user.username ? `@${user.username} · ` : ''}
                {user.email}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/45 pt-0.5">
                {user.rollNo && (
                  <button
                    type="button"
                    onClick={() => copyValue('Roll No', user.rollNo)}
                    className="inline-flex items-center gap-1 font-mono hover:text-white transition-colors"
                  >
                    <Hash className="h-3 w-3" />
                    {user.rollNo}
                    <Copy className="h-2.5 w-2.5 opacity-60" />
                  </button>
                )}
                {(user.branch || user.yearOfStudy) && (
                  <span className="inline-flex items-center gap-1">
                    <GraduationCap className="h-3 w-3" />
                    {[user.branch, user.yearOfStudy ? `${user.yearOfStudy} Year` : ''].filter(Boolean).join(' · ')}
                  </span>
                )}
                {user.phone && (
                  <a href={`tel:${user.phone}`} className="inline-flex items-center gap-1 hover:text-emerald-400">
                    <Phone className="h-3 w-3" />
                    {user.phone}
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user.email && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 rounded-xl border-white/10 bg-white/[0.04] text-xs font-semibold text-white hover:bg-white/[0.08]"
              >
                <a href={`mailto:${user.email}`}>
                  <Mail className="mr-1.5 h-3.5 w-3.5 text-[#4285F4]" />
                  Email
                </a>
              </Button>
            )}
            {user.username && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 rounded-xl border-white/10 bg-white/[0.04] text-xs font-semibold text-white hover:bg-white/[0.08]"
              >
                <Link href={`/profile/${encodeURIComponent(user.username)}`} target="_blank">
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  Public Profile
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Stats Bento Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Events Registered</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">{totalRegistered}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
            <Calendar className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Events Attended</p>
            <p className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">{totalAttended}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
            <UserCheck className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Attendance Rate</p>
            <p className="mt-1 text-2xl font-bold text-amber-300 tabular-nums">{attendanceRate}%</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-300">
            <TrendingUp className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Member Since</p>
            <p className="mt-1 text-sm font-semibold text-white">
              {safeFormat(user.createdAt, 'MMM d, yyyy')}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/55">
            <Clock className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="history" className="space-y-4">
        <TabsList className="h-10 rounded-xl border border-white/[0.08] bg-[#0B0B0D] p-1">
          <TabsTrigger
            value="history"
            className="rounded-lg text-xs font-semibold data-[state=active]:bg-[#4285F4]/20 data-[state=active]:text-[#7AB0FF]"
          >
            Event History ({totalRegistered})
          </TabsTrigger>
          <TabsTrigger
            value="account"
            className="rounded-lg text-xs font-semibold data-[state=active]:bg-white/10 data-[state=active]:text-white"
          >
            Account & Access
          </TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="mt-0">
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0B0D]">
            <Table>
              <TableHeader>
                <TableRow className="border-white/[0.06] hover:bg-transparent">
                  <TableHead className="pl-5 text-[10px] font-semibold uppercase tracking-wider text-white/45">Event</TableHead>
                  <TableHead className="hidden sm:table-cell text-[10px] font-semibold uppercase tracking-wider text-white/45">Category</TableHead>
                  <TableHead className="hidden md:table-cell text-[10px] font-semibold uppercase tracking-wider text-white/45">Event Date</TableHead>
                  <TableHead className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Status</TableHead>
                  <TableHead className="hidden md:table-cell text-[10px] font-semibold uppercase tracking-wider text-white/45">Checked In At</TableHead>
                  <TableHead className="pr-5 text-right text-[10px] font-semibold uppercase tracking-wider text-white/45">Open</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {historyPagination.paginatedItems.length > 0 ? (
                  historyPagination.paginatedItems.map((item) => (
                    <TableRow
                      key={`${item.eventId}-${item.registrationId}`}
                      className="border-white/[0.05] hover:bg-white/[0.025]"
                    >
                      <TableCell className="pl-5 py-3.5 text-sm font-semibold text-white">
                        {item.eventTitle}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell py-3.5">
                        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-white/60">
                          {item.eventCategory}
                        </span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell py-3.5 text-xs text-white/55">
                        {safeFormat(item.eventDate, 'MMM d, yyyy')}
                      </TableCell>
                      <TableCell className="py-3.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            'rounded-full text-[10px] font-semibold uppercase px-2.5 py-0.5',
                            item.checkedIn
                              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                              : 'border-white/10 bg-white/[0.03] text-white/45'
                          )}
                        >
                          {item.checkedIn ? (
                            <span className="inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" />
                              Present
                            </span>
                          ) : (
                            'Registered'
                          )}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell py-3.5 text-xs text-white/45">
                        {item.checkedIn ? safeFormat(item.checkedInAt, 'PPp') : '—'}
                      </TableCell>
                      <TableCell className="pr-5 py-3.5 text-right">
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-8 rounded-lg border-white/10 bg-white/[0.03] px-2.5 text-[11px] font-medium text-white/80 hover:bg-white/[0.08]"
                        >
                          <Link href={`/admin/events/${item.eventId}`}>
                            View Event
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-28 text-center text-xs text-white/40">
                      This user has not registered for any events yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <BentoPagination
              page={historyPagination.page}
              totalPages={historyPagination.totalPages}
              totalItems={historyPagination.totalItems}
              pageSize={historyPagination.pageSize}
              onPageChange={historyPagination.setPage}
              onPageSizeChange={historyPagination.setPageSize}
              pageSizeOptions={[5, 8, 15, 30]}
              itemLabel="events"
              className="px-5 pb-4"
            />
          </div>
        </TabsContent>

        <TabsContent value="account" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white">Profile Details</h3>
              <dl className="space-y-3 text-xs">
                <div className="flex justify-between gap-4 border-b border-white/[0.05] pb-2.5">
                  <dt className="text-white/45">UID</dt>
                  <dd className="font-mono text-white/80 truncate">{user.uid}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-white/[0.05] pb-2.5">
                  <dt className="text-white/45">Email</dt>
                  <dd className="text-white/80 truncate">{user.email || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-white/[0.05] pb-2.5">
                  <dt className="text-white/45">Phone</dt>
                  <dd className="font-mono text-white/80">{user.phone || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-white/[0.05] pb-2.5">
                  <dt className="text-white/45">Roll Number</dt>
                  <dd className="font-mono text-white/80">{user.rollNo || '—'}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-white/45">Bio</dt>
                  <dd className="text-white/70 text-right max-w-[65%]">{user.bio || '—'}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#4285F4]" />
                Access & Permissions
              </h3>

              {data.isGuest ? (
                <p className="text-xs text-white/50 leading-relaxed">
                  This attendee registered as a guest and does not have a full user account in the `users` collection yet.
                </p>
              ) : canManageRoles ? (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/70">Assigned Role</label>
                    <div className="flex items-center gap-2">
                      <Select
                        value={user.role}
                        disabled={savingRole}
                        onValueChange={(val) => handleRoleUpdate(val as Role)}
                      >
                        <SelectTrigger className="h-10 rounded-xl border-white/10 bg-[#050507] text-xs text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-white/10 bg-[#0B0B0D] text-white">
                          {Object.entries(ROLE_LABELS).map(([k, label]) => (
                            <SelectItem key={k} value={k}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {savingRole && <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" />}
                    </div>
                  </div>

                  {user.role === 'panel' && (
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-white/70">Panel Domain</label>
                      <Select
                        value={user.domain || 'gen_ai'}
                        disabled={savingRole}
                        onValueChange={handleDomainUpdate}
                      >
                        <SelectTrigger className="h-10 rounded-xl border-white/10 bg-[#050507] text-xs text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-white/10 bg-[#0B0B0D] text-white">
                          {DOMAIN_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#050507] px-4 py-3">
                    <div>
                      <p className="text-xs font-semibold text-white/85">Disable Account</p>
                      <p className="text-[11px] text-white/40">Block access while keeping event history.</p>
                    </div>
                    <Switch
                      checked={user.disabled}
                      disabled={savingDisabled}
                      onCheckedChange={handleToggleDisabled}
                    />
                  </div>
                </div>
              ) : (
                <p className="text-xs text-white/50">
                  Only Super Admins can modify user roles or disable accounts. Current role: <span className="font-semibold text-white">{roleLabel}</span>.
                </p>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
