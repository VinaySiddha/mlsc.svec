'use client';

import { useEffect, useMemo, useState, useTransition, use } from 'react';
import { format } from 'date-fns';
import { notFound } from 'next/navigation';
import {
  Loader2,
  Search,
  X,
  SlidersHorizontal,
  Phone,
  Trash2,
  ScanLine,
  Users,
  CheckSquare,
  BarChart3,
  Mail,
  MessageSquareQuote,
  RotateCcw,
  Copy,
  ClipboardCheck,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  getEventRegistrations,
  getEventById,
  sendReminderEmails,
  sendFeedbackEmails,
  checkInRegistrantAction,
  exportEventRegistrationsToCsv,
  deleteEventRegistrationAction,
} from '@/lib/go-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { QRScanner } from '@/components/admin/qr-scanner';
import {
  AttendeeProfileDrawer,
  type DrawerRegistration,
} from '@/components/admin/attendee-profile-drawer';
import { EventRegistrationsHeader } from '@/components/admin/events/event-registrations-header';
import { EventRegistrationsBento } from '@/components/admin/events/event-registrations-bento';
import { cn } from '@/lib/utils';
import { BentoPagination, usePagination } from '@/components/ui/bento-pagination';

interface EventData {
  id: string;
  title: string;
  category?: string;
  date: string;
  time: string;
  venue: string;
  feedbackLink?: string;
  registrationOpen: boolean;
  registrationLimit?: number;
  [key: string]: any;
}

const AVATAR_COLORS = [
  'bg-red-500/10 text-red-400 border-red-500/20',
  'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  'bg-blue-500/10 text-blue-400 border-blue-500/20',
  'bg-amber-500/10 text-amber-400 border-amber-500/20',
  'bg-purple-500/10 text-purple-400 border-purple-500/20',
  'bg-pink-500/10 text-pink-400 border-pink-500/20',
  'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  'bg-teal-500/10 text-teal-400 border-teal-500/20',
];

function getInitials(name: string) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}

function getAvatarColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash % AVATAR_COLORS.length)];
}

export default function EventRegistrationsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: eventId } = use(params);
  const { toast } = useToast();

  const [event, setEvent] = useState<EventData | null>(null);
  const [registrations, setRegistrations] = useState<DrawerRegistration[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, startTransition] = useTransition();
  const [actionType, setActionType] = useState<
    'reminders' | 'feedback' | 'bulkCheckIn' | 'reset' | null
  >(null);
  const [exporting, setExporting] = useState<'xlsx' | 'csv' | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals / Drawers
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [deletingReg, setDeletingReg] = useState<{
    id: string;
    name: string;
    userId?: string;
  } | null>(null);
  const [selectedReg, setSelectedReg] = useState<DrawerRegistration | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Bulk Check-In
  const [bulkRollNumbers, setBulkRollNumbers] = useState('');
  const [bulkProgress, setBulkProgress] = useState({ current: 0, total: 0 });

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const eventResult = await getEventById(eventId);
        if (eventResult.error || !eventResult.event) {
          throw new Error(eventResult.error || 'Event not found');
        }
        setEvent(eventResult.event);

        const registrationsResult = await getEventRegistrations(eventId);
        if (registrationsResult.error) {
          throw new Error(registrationsResult.error);
        }
        setRegistrations(registrationsResult.registrations || []);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, [eventId]);

  const branches = useMemo(
    () => Array.from(new Set(registrations.map((r) => r.branch).filter(Boolean))).sort(),
    [registrations]
  );

  const years = useMemo(
    () => Array.from(new Set(registrations.map((r) => r.yearOfStudy).filter(Boolean))).sort(),
    [registrations]
  );

  const filteredRegistrations = useMemo(() => {
    return registrations.filter((reg) => {
      if (branchFilter !== 'all' && reg.branch !== branchFilter) return false;
      if (yearFilter !== 'all' && reg.yearOfStudy !== yearFilter) return false;
      if (statusFilter === 'present' && !reg.checkedIn) return false;
      if (statusFilter === 'absent' && reg.checkedIn) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          reg.name?.toLowerCase().includes(q) ||
          reg.email?.toLowerCase().includes(q) ||
          reg.rollNo?.toLowerCase().includes(q) ||
          reg.phone?.includes(q)
        );
      }
      return true;
    });
  }, [registrations, branchFilter, yearFilter, statusFilter, searchQuery]);

  const pagination = usePagination(
    filteredRegistrations,
    15,
    `${branchFilter}|${yearFilter}|${statusFilter}|${searchQuery}`
  );

  const checkedInCount = useMemo(
    () => registrations.filter((r) => r.checkedIn).length,
    [registrations]
  );

  const analyticsData = useMemo(() => {
    const branchCounts: Record<string, { total: number; present: number }> = {};
    const yearCounts: Record<string, { total: number; present: number }> = {};

    registrations.forEach((reg) => {
      if (reg.branch) {
        if (!branchCounts[reg.branch]) branchCounts[reg.branch] = { total: 0, present: 0 };
        branchCounts[reg.branch].total += 1;
        if (reg.checkedIn) branchCounts[reg.branch].present += 1;
      }
      if (reg.yearOfStudy) {
        if (!yearCounts[reg.yearOfStudy]) yearCounts[reg.yearOfStudy] = { total: 0, present: 0 };
        yearCounts[reg.yearOfStudy].total += 1;
        if (reg.checkedIn) yearCounts[reg.yearOfStudy].present += 1;
      }
    });

    const totalLen = Math.max(1, registrations.length);
    return {
      branches: Object.entries(branchCounts)
        .sort((a, b) => b[1].total - a[1].total)
        .map(([name, c]) => ({
          name,
          count: c.total,
          present: c.present,
          percent: Math.round((c.total / totalLen) * 100),
        })),
      years: Object.entries(yearCounts)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([name, c]) => ({
          name,
          count: c.total,
          present: c.present,
          percent: Math.round((c.total / totalLen) * 100),
        })),
    };
  }, [registrations]);

  const hasActiveFilters =
    Boolean(searchQuery) ||
    branchFilter !== 'all' ||
    yearFilter !== 'all' ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setBranchFilter('all');
    setYearFilter('all');
    setStatusFilter('all');
  };

  const handleCheckInSuccess = (updatedReg: any) => {
    setRegistrations((prev) =>
      prev.map((reg) => (reg.id === updatedReg.id ? { ...reg, ...updatedReg } : reg))
    );
    setSelectedReg((prev) =>
      prev && prev.id === updatedReg.id ? { ...prev, ...updatedReg } : prev
    );
  };

  const handleToggleCheckIn = async (registrationId: string, currentStatus: boolean) => {
    setTogglingId(registrationId);
    try {
      const newStatus = !currentStatus;
      const result = await checkInRegistrantAction(eventId, registrationId, newStatus);
      if (result.error) {
        toast({ variant: 'destructive', title: 'Operation Failed', description: result.error });
      } else if (result.registration) {
        handleCheckInSuccess(result.registration);
        toast({
          title: newStatus ? 'Attendee Checked In' : 'Attendance Cancelled',
          description: `${result.registration.name} has been marked ${newStatus ? 'present' : 'absent'}.`,
        });
      }
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'An unexpected error occurred.' });
    } finally {
      setTogglingId(null);
    }
  };

  const handleExportXlsx = async () => {
    setExporting('xlsx');
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(eventId)}/export?format=xlsx`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || 'Export failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = event?.title
        ? event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
        : 'event';
      a.download = `${slug || 'event'}-registrations.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({
        title: 'Excel Exported',
        description: 'Downloaded 2-sheet workbook (Registrants + Branch & Year Summary).',
      });
    } catch (e: any) {
      toast({
        variant: 'destructive',
        title: 'Export Failed',
        description: e?.message || 'Could not export Excel workbook.',
      });
    } finally {
      setExporting(null);
    }
  };

  const handleExportCsv = async () => {
    setExporting('csv');
    try {
      const result = await exportEventRegistrationsToCsv(eventId);
      if (result.error) throw new Error(result.error);
      if (!result.csvData) {
        toast({ title: 'No Data Available', description: 'There are no registrations to export.' });
        return;
      }
      const blob = new Blob([result.csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      const fileTitle = event?.title
        ? event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
        : 'event';
      link.setAttribute('download', `${fileTitle}-registrations.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast({ title: 'Export Successful', description: 'Registrations list downloaded as CSV.' });
    } catch (e: any) {
      toast({
        variant: 'destructive',
        title: 'Export Failed',
        description: e?.message || 'CSV export failed.',
      });
    } finally {
      setExporting(null);
    }
  };

  const handleSendReminders = () => {
    setActionType('reminders');
    startTransition(async () => {
      try {
        const result = await sendReminderEmails(eventId);
        if (result.error) throw new Error(result.error);
        toast({
          title: 'Emails Sent!',
          description: `Reminder emails sent to ${result.count} participant(s).`,
        });
      } catch (e: any) {
        toast({
          variant: 'destructive',
          title: 'Failed to Send Reminders',
          description: e.message || 'An unknown error occurred.',
        });
      } finally {
        setActionType(null);
      }
    });
  };

  const handleSendFeedback = () => {
    if (!event?.feedbackLink) {
      toast({
        variant: 'destructive',
        title: 'No Feedback Link',
        description: 'Please add a feedback link to the event before sending emails.',
      });
      return;
    }
    setActionType('feedback');
    startTransition(async () => {
      try {
        const result = await sendFeedbackEmails(eventId);
        if (result.error) throw new Error(result.error);
        toast({
          title: 'Feedback Emails Sent!',
          description: `Feedback request emails sent to ${result.count} participant(s).`,
        });
      } catch (e: any) {
        toast({
          variant: 'destructive',
          title: 'Failed to Send Feedback Emails',
          description: e.message || 'An unknown error occurred.',
        });
      } finally {
        setActionType(null);
      }
    });
  };

  const handleBulkCheckIn = async () => {
    const lines = bulkRollNumbers
      .split(/[\n,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    if (lines.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No Input',
        description: 'Please paste or type at least one roll number.',
      });
      return;
    }

    setActionType('bulkCheckIn');
    setBulkProgress({ current: 0, total: lines.length });

    let checkInCount = 0;
    let failCount = 0;

    for (let i = 0; i < lines.length; i++) {
      const roll = lines[i];
      const matchedReg = registrations.find((r) => r.rollNo?.toUpperCase() === roll);
      if (matchedReg) {
        try {
          if (!matchedReg.checkedIn) {
            const result = await checkInRegistrantAction(eventId, matchedReg.id, true);
            if (result.registration) handleCheckInSuccess(result.registration);
          }
          checkInCount++;
        } catch {
          failCount++;
        }
      } else {
        failCount++;
      }
      setBulkProgress((prev) => ({ ...prev, current: i + 1 }));
    }

    setActionType(null);
    setBulkRollNumbers('');
    toast({
      title: 'Bulk Process Completed',
      description: `Checked in ${checkInCount} attendee(s).${failCount > 0 ? ` Skipped/failed ${failCount}.` : ''}`,
    });
  };

  const handleResetAllAttendance = async () => {
    setActionType('reset');
    setIsResetConfirmOpen(false);
    const checkedInRegs = registrations.filter((r) => r.checkedIn);
    if (checkedInRegs.length === 0) {
      toast({ title: 'Clean Slate', description: 'No attendees are currently checked in.' });
      setActionType(null);
      return;
    }

    let resetCount = 0;
    for (const reg of checkedInRegs) {
      try {
        const result = await checkInRegistrantAction(eventId, reg.id, false);
        if (result.registration) handleCheckInSuccess(result.registration);
        resetCount++;
      } catch (err) {
        console.error(`Failed resetting ${reg.id}:`, err);
      }
    }

    setActionType(null);
    toast({
      title: 'Attendance Reset',
      description: `Reset check-in status to absent for ${resetCount} participant(s).`,
    });
  };

  const handleDeleteParticipant = async () => {
    if (!deletingReg) return;
    const { id: targetId, name: targetName, userId: targetUserId } = deletingReg;
    setDeletingReg(null);

    try {
      const result = await deleteEventRegistrationAction(eventId, targetId, targetUserId);
      if (result.error) {
        toast({ variant: 'destructive', title: 'Deletion Failed', description: result.error });
      } else {
        setRegistrations((prev) => prev.filter((r) => r.id !== targetId));
        setSelectedReg((prev) => (prev?.id === targetId ? null : prev));
        toast({
          title: 'Participant Removed',
          description: `${targetName} has been deregistered.`,
        });
      }
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Unexpected deletion error.' });
    }
  };

  const handleCopyEmails = (filteredOnly: boolean) => {
    const targets = filteredOnly ? filteredRegistrations : registrations;
    if (targets.length === 0) {
      toast({ title: 'No Emails', description: 'There are no email addresses to copy.' });
      return;
    }
    const emails = targets.map((r) => r.email).filter(Boolean).join(', ');
    navigator.clipboard
      .writeText(emails)
      .then(() => toast({ title: 'Copied to Clipboard', description: `Copied ${targets.length} email(s).` }))
      .catch(() => toast({ variant: 'destructive', title: 'Copy Failed' }));
  };

  const formattedEventDate = useMemo(() => {
    if (!event?.date) return '';
    try {
      return format(new Date(event.date), 'PPP');
    } catch {
      return String(event.date);
    }
  }, [event?.date]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-white">
        <Loader2 className="h-7 w-7 animate-spin text-[#4285F4]" />
        <p className="mt-3 text-xs text-white/45">Loading event registrations...</p>
      </div>
    );
  }

  if (error || !event) {
    notFound();
  }

  return (
    <div className="space-y-6 pb-20 md:pb-4">
      <EventRegistrationsHeader
        eventId={eventId}
        title={event.title}
        category={event.category}
        registrationOpen={event.registrationOpen}
        formattedDate={formattedEventDate}
        time={event.time}
        venue={event.venue}
        isBusy={isSending || actionType !== null}
        exporting={exporting}
        hasFilteredRows={filteredRegistrations.length > 0}
        onOpenScanner={() => setIsScannerOpen(true)}
        onExportXlsx={handleExportXlsx}
        onExportCsv={handleExportCsv}
        onCopyEmails={handleCopyEmails}
      />

      <EventRegistrationsBento
        total={registrations.length}
        checkedIn={checkedInCount}
        limit={Number(event.registrationLimit || 0)}
        branches={analyticsData.branches}
      />

      {/* Tabbed Bento Workspace */}
      <Tabs defaultValue="registrants" className="space-y-4">
        <TabsList className="h-10 rounded-xl border border-white/[0.08] bg-[#0B0B0D] p-1 w-full sm:w-auto flex overflow-x-auto">
          <TabsTrigger value="registrants" className="rounded-lg text-xs font-semibold gap-1.5 data-[state=active]:bg-[#4285F4]/20 data-[state=active]:text-[#7AB0FF]">
            <Users className="h-3.5 w-3.5" />
            Registrants ({registrations.length})
          </TabsTrigger>
          <TabsTrigger value="attendance" className="rounded-lg text-xs font-semibold gap-1.5 data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-300">
            <CheckSquare className="h-3.5 w-3.5" />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="analytics" className="rounded-lg text-xs font-semibold gap-1.5 data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-300">
            <BarChart3 className="h-3.5 w-3.5" />
            Analytics
          </TabsTrigger>
          <TabsTrigger value="emails" className="rounded-lg text-xs font-semibold gap-1.5 data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-300">
            <Mail className="h-3.5 w-3.5" />
            Emails
          </TabsTrigger>
        </TabsList>

        {/* ──────── TAB 1: REGISTRANTS ──────── */}
        <TabsContent value="registrants" className="mt-0">
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0B0D]">
            <div className="border-b border-white/[0.06] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">Participants</h2>
                  <Badge className="rounded-full border border-white/10 bg-white/[0.04] text-[10px] font-medium text-white/60">
                    {filteredRegistrations.length} shown
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-white/35 hidden sm:inline">
                    Click any row to open attendee profile
                  </span>
                  {hasActiveFilters && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearFilters}
                      className="h-7 rounded-lg text-[11px] text-white/55 hover:text-white"
                    >
                      <X className="mr-1 h-3 w-3" />
                      Reset Filters
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                  <Input
                    placeholder="Search name, roll no, email..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-9 rounded-xl border-white/10 bg-[#050507] pl-9 pr-8 text-xs text-white placeholder:text-white/30"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-9 rounded-xl border-white/10 bg-[#050507] text-xs text-white/80">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="h-3.5 w-3.5 text-white/40" />
                      <SelectValue placeholder="All Attendance" />
                    </div>
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-white/10 bg-[#0B0B0D] text-white/85">
                    <SelectItem value="all">All Attendance</SelectItem>
                    <SelectItem value="present">Present (Checked In)</SelectItem>
                    <SelectItem value="absent">Absent</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={branchFilter} onValueChange={setBranchFilter}>
                  <SelectTrigger className="h-9 rounded-xl border-white/10 bg-[#050507] text-xs text-white/80">
                    <SelectValue placeholder="All Branches" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-white/10 bg-[#0B0B0D] text-white/85">
                    <SelectItem value="all">All Branches</SelectItem>
                    {branches.map((b) => (
                      <SelectItem key={b} value={b}>{b}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={yearFilter} onValueChange={setYearFilter}>
                  <SelectTrigger className="h-9 rounded-xl border-white/10 bg-[#050507] text-xs text-white/80">
                    <SelectValue placeholder="All Years" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl border-white/10 bg-[#0B0B0D] text-white/85">
                    <SelectItem value="all">All Years</SelectItem>
                    {years.map((y) => (
                      <SelectItem key={y} value={y}>{y} Year</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/[0.06] hover:bg-transparent">
                    <TableHead className="pl-5 w-12" />
                    <TableHead className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Participant</TableHead>
                    <TableHead className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Roll No</TableHead>
                    <TableHead className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Branch / Year</TableHead>
                    <TableHead className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Registered</TableHead>
                    <TableHead className="text-[10px] font-semibold uppercase tracking-wider text-white/45">Status</TableHead>
                    <TableHead className="pr-5 text-right text-[10px] font-semibold uppercase tracking-wider text-white/45">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagination.paginatedItems.length > 0 ? (
                    pagination.paginatedItems.map((reg) => (
                      <TableRow
                        key={reg.id}
                        onClick={() => setSelectedReg(reg)}
                        className="cursor-pointer border-white/[0.05] hover:bg-white/[0.03] transition-colors"
                      >
                        <TableCell className="pl-5 py-3">
                          <div className={cn('flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold', getAvatarColor(reg.name))}>
                            {getInitials(reg.name)}
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <p className="text-sm font-semibold text-white">{reg.name}</p>
                          <p className="text-xs text-white/45">{reg.email}</p>
                        </TableCell>
                        <TableCell className="py-3 font-mono text-xs text-white/75">
                          {reg.rollNo}
                        </TableCell>
                        <TableCell className="py-3 text-xs text-white/75">
                          {reg.branch} <span className="text-white/30">•</span> {reg.yearOfStudy} Yr
                        </TableCell>
                        <TableCell className="py-3 text-xs text-white/45">
                          {(() => {
                            try {
                              return format(new Date(reg.registeredAt), 'MMM d, yyyy');
                            } catch {
                              return '—';
                            }
                          })()}
                        </TableCell>
                        <TableCell className="py-3">
                          <Badge
                            variant="outline"
                            className={cn(
                              'rounded-full text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5',
                              reg.checkedIn
                                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                                : 'border-white/10 bg-white/[0.03] text-white/45'
                            )}
                          >
                            {reg.checkedIn ? 'Present' : 'Absent'}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className="pr-5 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletingReg({ id: reg.id, name: reg.name, userId: reg.userId })}
                              className="h-8 w-8 rounded-lg text-white/40 hover:bg-rose-500/15 hover:text-rose-400"
                              title={`Remove ${reg.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                            {reg.phone && (
                              <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 rounded-lg text-white/40 hover:bg-white/[0.06] hover:text-[#7AB0FF]"
                                title={`Call ${reg.name}`}
                              >
                                <a href={`tel:${reg.phone}`}>
                                  <Phone className="h-3.5 w-3.5" />
                                </a>
                              </Button>
                            )}
                            <Button
                              onClick={() => handleToggleCheckIn(reg.id, Boolean(reg.checkedIn))}
                              variant="outline"
                              size="sm"
                              disabled={togglingId === reg.id}
                              className={cn(
                                'h-8 rounded-lg border-white/10 bg-[#050507] px-3 text-[11px] font-semibold',
                                reg.checkedIn
                                  ? 'text-white/60 hover:bg-rose-500/15 hover:text-rose-300'
                                  : 'text-emerald-400 hover:bg-emerald-500/15 hover:border-emerald-500/30'
                              )}
                            >
                              {togglingId === reg.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : reg.checkedIn ? (
                                'Undo'
                              ) : (
                                'Check In'
                              )}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="h-32 text-center text-xs text-white/40">
                        {hasActiveFilters ? 'No registrations match the filters.' : 'No registrations yet.'}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Card List */}
            <div className="block md:hidden p-4 space-y-3">
              {pagination.paginatedItems.length > 0 ? (
                pagination.paginatedItems.map((reg) => (
                  <div
                    key={reg.id}
                    onClick={() => setSelectedReg(reg)}
                    className="rounded-xl border border-white/[0.08] bg-[#050507] p-4 space-y-3 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold', getAvatarColor(reg.name))}>
                          {getInitials(reg.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">{reg.name}</p>
                          <p className="truncate text-[11px] text-white/45">{reg.email}</p>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn(
                          'rounded-full text-[9px] font-semibold uppercase px-2 py-0.5 shrink-0',
                          reg.checkedIn
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                            : 'border-white/10 bg-white/[0.03] text-white/45'
                        )}
                      >
                        {reg.checkedIn ? 'Present' : 'Absent'}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-white/60">
                      <span className="font-mono">{reg.rollNo}</span>
                      <span className="text-right">{reg.branch} · {reg.yearOfStudy} Yr</span>
                    </div>
                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => setDeletingReg({ id: reg.id, name: reg.name, userId: reg.userId })}
                        className="h-8 w-8 rounded-lg border-white/10 text-white/45 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        onClick={() => handleToggleCheckIn(reg.id, Boolean(reg.checkedIn))}
                        variant="outline"
                        size="sm"
                        disabled={togglingId === reg.id}
                        className="h-8 flex-1 rounded-lg border-white/10 text-[11px] font-semibold"
                      >
                        {togglingId === reg.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : reg.checkedIn ? (
                          'Undo Check-In'
                        ) : (
                          'Check In'
                        )}
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-10 text-center text-xs text-white/40">No registrations match filters.</p>
              )}
            </div>

            <BentoPagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              pageSizeOptions={[10, 15, 25, 50, 100]}
              itemLabel="registrants"
              className="px-4 sm:px-5 pb-4"
            />
          </div>
        </TabsContent>

        {/* ──────── TAB 2: ATTENDANCE TOOLS ──────── */}
        <TabsContent value="attendance" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Bulk Check-In */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 text-emerald-400" />
                  Bulk Roll-Number Check-In
                </h3>
                <p className="mt-1 text-xs text-white/45">
                  Paste student roll numbers separated by commas or newlines to mark them present at once.
                </p>
              </div>
              <Textarea
                placeholder={'22A81A0501\n22A81A0502, 22A81A0503'}
                value={bulkRollNumbers}
                onChange={(e) => setBulkRollNumbers(e.target.value)}
                disabled={actionType === 'bulkCheckIn'}
                className="min-h-36 rounded-xl border-white/10 bg-[#050507] text-sm text-white placeholder:text-white/25"
              />
              {actionType === 'bulkCheckIn' && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-white/55">
                    <span>Processing...</span>
                    <span className="tabular-nums">{bulkProgress.current} / {bulkProgress.total}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${(bulkProgress.current / Math.max(1, bulkProgress.total)) * 100}%` }}
                    />
                  </div>
                </div>
              )}
              <Button
                onClick={handleBulkCheckIn}
                disabled={actionType === 'bulkCheckIn' || !bulkRollNumbers.trim()}
                className="h-9 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {actionType === 'bulkCheckIn' && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Verify & Check In
              </Button>
            </div>

            {/* Scanner & Danger Zone */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-3">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <ScanLine className="h-4 w-4 text-[#4285F4]" />
                  Live QR Ticket Scanner
                </h3>
                <p className="text-xs text-white/45">
                  Open the camera scanner to check in attendees instantly as they arrive at the venue.
                </p>
                <Button
                  onClick={() => setIsScannerOpen(true)}
                  className="h-9 rounded-xl bg-[#4285F4] px-4 text-xs font-semibold text-white hover:bg-[#3367D6]"
                >
                  <ScanLine className="mr-1.5 h-3.5 w-3.5" />
                  Launch QR Scanner
                </Button>
              </div>

              <div className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.04] p-5 space-y-3">
                <h3 className="text-sm font-semibold text-rose-300 flex items-center gap-2">
                  <RotateCcw className="h-4 w-4" />
                  Reset All Attendance
                </h3>
                <p className="text-xs text-white/50">
                  Marks every checked-in attendee back to Absent. Registration tickets remain intact.
                </p>
                <Button
                  variant="outline"
                  disabled={actionType === 'reset' || checkedInCount === 0}
                  onClick={() => setIsResetConfirmOpen(true)}
                  className="h-9 rounded-xl border-rose-500/30 bg-rose-500/10 px-4 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  {actionType === 'reset' && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  Reset Attendance ({checkedInCount})
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ──────── TAB 3: ANALYTICS ──────── */}
        <TabsContent value="analytics" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Users className="h-4 w-4 text-[#4285F4]" />
                Branch Breakdown
              </h3>
              {analyticsData.branches.length === 0 ? (
                <p className="py-12 text-center text-xs text-white/40">No branch data yet.</p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analyticsData.branches}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: '#a1a1aa', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0B0B0D',
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#fff',
                        }}
                      />
                      <Bar dataKey="count" name="Registered" fill="#4285F4" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="present" name="Present" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Calendar className="h-4 w-4 text-emerald-400" />
                Academic Year Breakdown
              </h3>
              {analyticsData.years.length === 0 ? (
                <p className="py-12 text-center text-xs text-white/40">No year data yet.</p>
              ) : (
                <div className="space-y-3">
                  {analyticsData.years.map((y) => (
                    <div key={y.name} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-white/85">{y.name} Year</span>
                        <span className="text-white/50 tabular-nums">
                          {y.count} registered · <span className="text-emerald-400">{y.present} present</span> ({y.percent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${y.percent}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        {/* ──────── TAB 4: EMAILS ──────── */}
        <TabsContent value="emails" className="mt-0">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-[#4285F4] border border-blue-500/20">
                  <Mail className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-white">Event Reminders</h3>
                <p className="text-xs text-white/45">
                  Send schedule, venue, and event link reminder emails to all {registrations.length} registrant(s).
                </p>
              </div>
              <Button
                onClick={handleSendReminders}
                disabled={isSending || registrations.length === 0}
                className="h-9 rounded-xl bg-[#4285F4] text-xs font-semibold text-white hover:bg-[#3367D6]"
              >
                {isSending && actionType === 'reminders' && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Send Reminders
              </Button>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  <MessageSquareQuote className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-white">Feedback Forms</h3>
                <p className="text-xs text-white/45">
                  {event.feedbackLink
                    ? 'Send post-event feedback form emails to all registered participants.'
                    : 'Add a feedback link in Edit Event before sending feedback emails.'}
                </p>
              </div>
              <Button
                onClick={handleSendFeedback}
                disabled={isSending || !event.feedbackLink || registrations.length === 0}
                variant="outline"
                className="h-9 rounded-xl border-white/10 bg-white/[0.04] text-xs font-semibold text-white hover:bg-white/[0.08]"
              >
                {isSending && actionType === 'feedback' && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Send Feedback Emails
              </Button>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  <Copy className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-white">Clipboard Lists</h3>
                <p className="text-xs text-white/45">
                  Quickly copy email addresses to use in Gmail BCC or external tools.
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleCopyEmails(false)}
                  variant="outline"
                  className="h-9 flex-1 rounded-xl border-white/10 bg-white/[0.04] text-xs font-semibold text-white hover:bg-white/[0.08]"
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  All ({registrations.length})
                </Button>
                <Button
                  onClick={() => handleCopyEmails(true)}
                  disabled={filteredRegistrations.length === 0}
                  variant="outline"
                  className="h-9 flex-1 rounded-xl border-white/10 bg-white/[0.04] text-xs font-semibold text-white hover:bg-white/[0.08]"
                >
                  <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" />
                  Filtered ({filteredRegistrations.length})
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Mobile FAB Scanner */}
      <div className="fixed bottom-6 right-6 z-40 md:hidden">
        <Button
          onClick={() => setIsScannerOpen(true)}
          className="h-13 w-13 rounded-full bg-emerald-600 p-3.5 text-white shadow-xl hover:bg-emerald-500"
        >
          <ScanLine className="h-5 w-5" />
        </Button>
      </div>

      {/* Attendee Slide-Over Drawer */}
      <AttendeeProfileDrawer
        registration={selectedReg}
        eventTitle={event.title}
        open={selectedReg !== null}
        onOpenChange={(open) => !open && setSelectedReg(null)}
        toggling={Boolean(selectedReg && togglingId === selectedReg.id)}
        onToggleCheckIn={handleToggleCheckIn}
        onDelete={(reg) => setDeletingReg(reg)}
      />

      {/* QR Scanner */}
      <QRScanner
        eventId={eventId}
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onCheckInSuccess={handleCheckInSuccess}
      />

      {/* Reset Attendance Dialog */}
      <AlertDialog open={isResetConfirmOpen} onOpenChange={setIsResetConfirmOpen}>
        <AlertDialogContent className="rounded-2xl border-white/10 bg-[#0B0B0D] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Reset All Attendance?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-white/50">
              This resets check-in status for all {checkedInCount} checked-in participants back to Absent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl border-white/10 bg-transparent text-white/70">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleResetAllAttendance} className="rounded-xl bg-rose-600 text-white hover:bg-rose-500">
              Reset Attendance
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Participant Dialog */}
      <AlertDialog open={deletingReg !== null} onOpenChange={(open) => !open && setDeletingReg(null)}>
        <AlertDialogContent className="rounded-2xl border-white/10 bg-[#0B0B0D] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Participant?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-white/50">
              Remove {deletingReg?.name} from this event? This cancels their registration ticket and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl border-white/10 bg-transparent text-white/70">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteParticipant} className="rounded-xl bg-rose-600 text-white hover:bg-rose-500">
              Remove Participant
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
