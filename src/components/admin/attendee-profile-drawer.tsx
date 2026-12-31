'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import {
  Mail,
  Phone,
  Copy,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Trash2,
  Loader2,
  Calendar,
  Clock,
  GraduationCap,
  Hash,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export interface DrawerRegistration {
  id: string;
  userId?: string;
  name: string;
  email: string;
  rollNo: string;
  phone: string;
  branch: string;
  yearOfStudy: string;
  registeredAt: string;
  checkedIn?: boolean;
  checkedInAt?: string;
}

interface AttendeeProfileDrawerProps {
  registration: DrawerRegistration | null;
  eventTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toggling: boolean;
  onToggleCheckIn: (registrationId: string, currentStatus: boolean) => void;
  onDelete: (reg: { id: string; name: string; userId?: string }) => void;
}

function getInitials(name: string) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}

function safeFormat(dateStr?: string) {
  if (!dateStr) return '—';
  try {
    return format(new Date(dateStr), 'PPp');
  } catch {
    return dateStr;
  }
}

export function AttendeeProfileDrawer({
  registration,
  eventTitle,
  open,
  onOpenChange,
  toggling,
  onToggleCheckIn,
  onDelete,
}: AttendeeProfileDrawerProps) {
  const { toast } = useToast();

  if (!registration) return null;

  const isPresent = Boolean(registration.checkedIn);
  const profileTarget = registration.userId || registration.email || registration.id;
  const profileHref = `/admin/users/${encodeURIComponent(profileTarget)}`;

  const copyText = (label: string, text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => toast({ title: `${label} Copied`, description: text }))
      .catch(() => toast({ variant: 'destructive', title: 'Copy Failed' }));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md border-l border-white/10 bg-[#0B0B0D] text-white p-0 flex flex-col"
      >
        <SheetHeader className="border-b border-white/[0.08] p-6 text-left">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#4285F4]/30 bg-[#4285F4]/15 text-lg font-bold text-[#7AB0FF]">
              {getInitials(registration.name)}
            </div>
            <div className="min-w-0 flex-1 pr-6">
              <SheetTitle className="text-lg font-bold text-white truncate">
                {registration.name}
              </SheetTitle>
              <SheetDescription className="text-xs text-white/45 truncate mt-0.5">
                {registration.email || 'No email provided'}
              </SheetDescription>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="outline"
                  className={cn(
                    'rounded-full text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5',
                    isPresent
                      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-white/[0.04] text-white/50'
                  )}
                >
                  {isPresent ? 'Present' : 'Absent'}
                </Badge>
                {registration.branch && (
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-white/70">
                    {registration.branch}
                  </span>
                )}
                {registration.yearOfStudy && (
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-white/70">
                    {registration.yearOfStudy} Year
                  </span>
                )}
              </div>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Quick Contact Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            {registration.email && (
              <Button
                asChild
                variant="outline"
                className="h-9 rounded-xl border-white/10 bg-white/[0.03] text-xs font-medium text-white/85 hover:bg-white/[0.07]"
              >
                <a href={`mailto:${registration.email}`}>
                  <Mail className="mr-1.5 h-3.5 w-3.5 text-[#4285F4]" />
                  Email
                </a>
              </Button>
            )}
            {registration.phone && (
              <Button
                asChild
                variant="outline"
                className="h-9 rounded-xl border-white/10 bg-white/[0.03] text-xs font-medium text-white/85 hover:bg-white/[0.07]"
              >
                <a href={`tel:${registration.phone}`}>
                  <Phone className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                  Call
                </a>
              </Button>
            )}
          </div>

          {/* Info Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#050507] divide-y divide-white/[0.06]">
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="flex items-center gap-2 text-white/45">
                <Hash className="h-3.5 w-3.5" />
                Roll Number
              </span>
              <button
                type="button"
                onClick={() => copyText('Roll Number', registration.rollNo || '')}
                className="flex items-center gap-1.5 font-mono font-semibold text-white hover:text-[#7AB0FF] transition-colors"
              >
                {registration.rollNo || '—'}
                {registration.rollNo && <Copy className="h-3 w-3 opacity-50" />}
              </button>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="flex items-center gap-2 text-white/45">
                <Mail className="h-3.5 w-3.5" />
                Email
              </span>
              <button
                type="button"
                onClick={() => copyText('Email', registration.email || '')}
                className="flex items-center gap-1.5 text-white/85 hover:text-[#7AB0FF] truncate max-w-[200px] transition-colors"
              >
                <span className="truncate">{registration.email || '—'}</span>
                {registration.email && <Copy className="h-3 w-3 shrink-0 opacity-50" />}
              </button>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="flex items-center gap-2 text-white/45">
                <Phone className="h-3.5 w-3.5" />
                Phone
              </span>
              <span className="text-white/85 font-mono">{registration.phone || '—'}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 text-xs">
              <span className="flex items-center gap-2 text-white/45">
                <GraduationCap className="h-3.5 w-3.5" />
                Academic
              </span>
              <span className="text-white/85">
                {registration.branch || '—'} · {registration.yearOfStudy ? `${registration.yearOfStudy} Year` : '—'}
              </span>
            </div>
          </div>

          {/* Registration Metadata */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#050507] p-4 space-y-2.5 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
              Event Registration
            </p>
            <p className="font-semibold text-white">{eventTitle}</p>
            <div className="flex items-center gap-2 text-white/55">
              <Calendar className="h-3.5 w-3.5 text-[#4285F4]" />
              <span>Registered: {safeFormat(registration.registeredAt)}</span>
            </div>
            {isPresent && (
              <div className="flex items-center gap-2 text-emerald-400">
                <Clock className="h-3.5 w-3.5" />
                <span>Checked in: {safeFormat(registration.checkedInAt)}</span>
              </div>
            )}
          </div>

          {/* Full Profile Link */}
          <Button
            asChild
            className="h-10 w-full rounded-xl bg-[#4285F4] text-xs font-semibold text-white hover:bg-[#3367D6]"
          >
            <Link href={profileHref}>
              <ExternalLink className="mr-2 h-3.5 w-3.5" />
              Open Full Profile & Event History
            </Link>
          </Button>
        </div>

        {/* Footer Controls */}
        <div className="border-t border-white/[0.08] p-4 flex items-center gap-2 bg-[#070709]">
          <Button
            type="button"
            disabled={toggling}
            onClick={() => onToggleCheckIn(registration.id, isPresent)}
            className={cn(
              'h-9 flex-1 rounded-xl text-xs font-semibold',
              isPresent
                ? 'bg-white/[0.06] text-white/80 hover:bg-rose-500/20 hover:text-rose-300 border border-white/10'
                : 'bg-emerald-600 text-white hover:bg-emerald-500'
            )}
          >
            {toggling ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : isPresent ? (
              <XCircle className="mr-1.5 h-3.5 w-3.5" />
            ) : (
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
            )}
            {isPresent ? 'Mark Absent' : 'Check In'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            title="Remove participant from event"
            onClick={() => {
              onOpenChange(false);
              onDelete({ id: registration.id, name: registration.name, userId: registration.userId });
            }}
            className="h-9 w-9 shrink-0 rounded-xl border-white/10 bg-white/[0.03] text-white/45 hover:border-rose-500/30 hover:bg-rose-500/15 hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
