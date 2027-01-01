'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { useRouter } from 'next/navigation';
import {
  Users,
  FileSpreadsheet,
  Pencil,
  Trash2,
  Loader2,
  MoreHorizontal,
  Search,
  ExternalLink,
  Copy,
  Calendar,
  MapPin,
  X,
  PlusCircle,
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { deleteEvent } from '@/lib/go-client';
import { ConfirmDeleteDialog } from '@/components/admin/confirm-delete-dialog';
import { Image } from '@/components/image';
import { cn } from '@/lib/utils';
import { BentoPagination, usePagination } from '@/components/ui/bento-pagination';

export interface EventsTableItem {
  id: string;
  title: string;
  category?: string;
  date: string;
  time?: string;
  venue?: string;
  bannerImage?: string;
  listImage?: string;
  registrationOpen: boolean;
  registrationLimit?: number;
  registrationFee?: number;
  registrationCount?: number;
  checkedInCount?: number;
}

interface EventsTableProps {
  events: EventsTableItem[];
}

export function EventsTable({ events }: EventsTableProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteEventId, setDeleteEventId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const { toast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter === 'open' && !ev.registrationOpen) return false;
      if (statusFilter === 'closed' && ev.registrationOpen) return false;
      if (!q) return true;
      return (
        ev.title?.toLowerCase().includes(q) ||
        ev.category?.toLowerCase().includes(q) ||
        ev.venue?.toLowerCase().includes(q)
      );
    });
  }, [events, search, statusFilter]);

  const pagination = usePagination(filteredEvents, 10, `${search}|${statusFilter}`);

  const handleExportExcel = async (ev: EventsTableItem) => {
    setExportingId(ev.id);
    try {
      const res = await fetch(`/api/admin/events/${encodeURIComponent(ev.id)}/export?format=xlsx`);
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || 'Export failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'event';
      a.download = `${slug}-registrations.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({
        title: 'Excel Exported',
        description: `Downloaded 2-sheet workbook for "${ev.title}".`,
      });
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Export Failed',
        description: err?.message || 'Could not download Excel file.',
      });
    } finally {
      setExportingId(null);
    }
  };

  const handleCopyPublicLink = (eventId: string) => {
    const url = `${window.location.origin}/events/${eventId}`;
    navigator.clipboard
      .writeText(url)
      .then(() => toast({ title: 'Link Copied', description: 'Public event link copied to clipboard.' }))
      .catch(() => toast({ variant: 'destructive', title: 'Copy Failed' }));
  };

  const handleDeleteConfirm = () => {
    if (!deleteEventId) return;
    const eventId = deleteEventId;
    startTransition(async () => {
      setIsDeleting(true);
      try {
        const result = await deleteEvent(eventId);
        if (result.error) throw new Error(result.error);
        toast({
          title: 'Event Deleted',
          description: 'The event has been successfully deleted.',
        });
        setDeleteEventId(null);
        router.refresh();
      } catch (error) {
        toast({
          variant: 'destructive',
          title: 'Deletion Failed',
          description: error instanceof Error ? error.message : 'An unknown error occurred',
        });
      } finally {
        setIsDeleting(false);
      }
    });
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
          <Input
            placeholder="Search events by title, category, venue..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 rounded-xl border-white/10 bg-[#050507] pl-9 pr-8 text-xs text-white placeholder:text-white/30"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#050507] p-1 w-fit">
          {(['all', 'open', 'closed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={cn(
                'rounded-lg px-3 py-1 text-[11px] font-semibold uppercase tracking-wider transition-colors',
                statusFilter === status
                  ? 'bg-[#4285F4]/20 text-[#7AB0FF]'
                  : 'text-white/45 hover:text-white/80'
              )}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#070709]">
        <Table>
          <TableHeader>
            <TableRow className="border-white/[0.06] hover:bg-transparent">
              <TableHead className="pl-5 text-[10px] font-semibold uppercase tracking-wider text-white/45">
                Event
              </TableHead>
              <TableHead className="hidden md:table-cell text-[10px] font-semibold uppercase tracking-wider text-white/45">
                Date & Venue
              </TableHead>
              <TableHead className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                Registrants
              </TableHead>
              <TableHead className="hidden sm:table-cell text-[10px] font-semibold uppercase tracking-wider text-white/45">
                Status
              </TableHead>
              <TableHead className="pr-5 text-right text-[10px] font-semibold uppercase tracking-wider text-white/45">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagination.paginatedItems.length > 0 ? (
              pagination.paginatedItems.map((event) => {
                const count = event.registrationCount ?? 0;
                const checkedIn = event.checkedInCount ?? 0;
                const limit = event.registrationLimit ?? 0;
                const fillPercent = limit > 0 ? Math.min(100, Math.round((count / limit) * 100)) : count > 0 ? Math.round((checkedIn / count) * 100) : 0;
                const thumb = event.listImage || event.bannerImage;
                let formattedDate = '';
                try {
                  formattedDate = format(new Date(event.date), 'MMM d, yyyy');
                } catch {
                  formattedDate = String(event.date);
                }

                return (
                  <TableRow
                    key={event.id}
                    className="border-white/[0.05] hover:bg-white/[0.025] transition-colors"
                  >
                    <TableCell className="pl-5 py-3.5">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                          {thumb ? (
                            <Image src={thumb} alt={event.title} fill className="object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-white/25">
                              <Calendar className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/events/${event.id}`}
                            className="block truncate text-sm font-semibold text-white hover:text-[#7AB0FF] transition-colors"
                          >
                            {event.title}
                          </Link>
                          <div className="mt-0.5 flex items-center gap-2">
                            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0 text-[10px] font-medium text-white/55">
                              {event.category || 'Workshop'}
                            </span>
                            {Number(event.registrationFee) > 0 && (
                              <span className="text-[10px] font-medium text-amber-300">
                                ₹{event.registrationFee}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="hidden md:table-cell py-3.5">
                      <div className="space-y-0.5 text-xs">
                        <p className="text-white/80 font-medium">{formattedDate}</p>
                        {event.venue && (
                          <p className="flex items-center gap-1 text-[11px] text-white/40 truncate max-w-[180px]">
                            <MapPin className="h-3 w-3 shrink-0" />
                            {event.venue}
                          </p>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="py-3.5 min-w-[150px]">
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-white tabular-nums">
                            {count}
                            {limit > 0 ? <span className="font-normal text-white/40"> / {limit}</span> : null}
                          </span>
                          <span className="text-[10px] text-emerald-400 tabular-nums">
                            {checkedIn} present
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              limit > 0 ? 'bg-[#4285F4]' : 'bg-emerald-500'
                            )}
                            style={{ width: `${fillPercent}%` }}
                          />
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="hidden sm:table-cell py-3.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          'rounded-full text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5',
                          event.registrationOpen
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                            : 'border-white/10 bg-white/[0.04] text-white/45'
                        )}
                      >
                        {event.registrationOpen ? 'Open' : 'Closed'}
                      </Badge>
                    </TableCell>

                    <TableCell className="pr-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          asChild
                          size="sm"
                          className="h-8 rounded-lg bg-[#4285F4]/15 border border-[#4285F4]/30 px-2.5 text-xs font-semibold text-[#7AB0FF] hover:bg-[#4285F4]/25 hover:text-white"
                        >
                          <Link href={`/admin/events/${event.id}`}>
                            <Users className="mr-1.5 h-3.5 w-3.5" />
                            Registrants
                          </Link>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          title="Download Excel (.xlsx)"
                          disabled={exportingId === event.id}
                          onClick={() => handleExportExcel(event)}
                          className="h-8 w-8 rounded-lg border-white/10 bg-white/[0.03] text-emerald-400 hover:bg-emerald-500/15 hover:border-emerald-500/30"
                        >
                          {exportingId === event.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                          )}
                          <span className="sr-only">Download Excel</span>
                        </Button>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8 rounded-lg border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.08] hover:text-white"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">More actions</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="w-44 rounded-xl border-white/10 bg-[#0B0B0D] text-white/85"
                          >
                            <DropdownMenuItem asChild className="cursor-pointer rounded-lg text-xs">
                              <Link href={`/admin/events/edit/${event.id}`}>
                                <Pencil className="mr-2 h-3.5 w-3.5" />
                                Edit Event
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleCopyPublicLink(event.id)}
                              className="cursor-pointer rounded-lg text-xs"
                            >
                              <Copy className="mr-2 h-3.5 w-3.5" />
                              Copy Public Link
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild className="cursor-pointer rounded-lg text-xs">
                              <Link href={`/events/${event.id}`} target="_blank">
                                <ExternalLink className="mr-2 h-3.5 w-3.5" />
                                View Public Page
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-white/[0.08]" />
                            <DropdownMenuItem
                              onClick={() => setDeleteEventId(event.id)}
                              className="cursor-pointer rounded-lg text-xs text-rose-400 focus:bg-rose-500/15 focus:text-rose-300"
                            >
                              <Trash2 className="mr-2 h-3.5 w-3.5" />
                              Delete Event
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="py-14 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-white/35 mb-3">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-medium text-white/80">
                    {search || statusFilter !== 'all'
                      ? 'No events match your filters'
                      : 'No events created yet'}
                  </p>
                  <p className="text-xs text-white/40 mt-1 mb-4">
                    {search || statusFilter !== 'all'
                      ? 'Try clearing your search term or switching the status tab.'
                      : 'Create your first event to start collecting registrations.'}
                  </p>
                  {search || statusFilter !== 'all' ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearch('');
                        setStatusFilter('all');
                      }}
                      className="rounded-xl border-white/[0.1] bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.08]"
                    >
                      Reset Filters
                    </Button>
                  ) : (
                    <Button
                      asChild
                      size="sm"
                      className="rounded-xl bg-[#4285F4]/15 text-[#8AB4F8] border border-[#4285F4]/30 hover:bg-[#4285F4]/25"
                    >
                      <Link href="/admin/events/new">
                        <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
                        Create Event
                      </Link>
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <BentoPagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        pageSizeOptions={[5, 10, 20, 50]}
        itemLabel="events"
      />

      <ConfirmDeleteDialog
        isOpen={deleteEventId !== null}
        onClose={() => setDeleteEventId(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Event?"
        description="This action cannot be undone. This will permanently delete the event and all of its registration data."
        isLoading={isDeleting || isPending}
      />
    </div>
  );
}
