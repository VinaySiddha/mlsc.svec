'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import {
  Search,
  Users,
  FileSpreadsheet,
  ArrowRight,
  Calendar,
  MapPin,
  Loader2,
  UserCheck,
  TrendingUp,
  X,
  PlusCircle,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Image } from '@/components/image';
import { cn } from '@/lib/utils';
import { BentoPagination, usePagination } from '@/components/ui/bento-pagination';
import type { EventWithStats } from '@/lib/go-client/admin-hub';
import { fetchGoEventExport } from '@/lib/go-client/events';

export function RegistrationsHubClient({ events }: { events: EventWithStats[] }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'closed' | 'has_registrants'>('all');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const { toast } = useToast();

  const totalRegs = events.reduce((s, e) => s + e.registrationCount, 0);
  const totalPresent = events.reduce((s, e) => s + e.checkedInCount, 0);
  const overallRate = totalRegs > 0 ? Math.round((totalPresent / totalRegs) * 100) : 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (filter === 'open' && !ev.registrationOpen) return false;
      if (filter === 'closed' && ev.registrationOpen) return false;
      if (filter === 'has_registrants' && ev.registrationCount === 0) return false;
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q)
      );
    });
  }, [events, search, filter]);

  const pagination = usePagination(filtered, 9, `${search}|${filter}`);

  const handleExport = async (ev: EventWithStats) => {
    setExportingId(ev.id);
    try {
      const res = await fetchGoEventExport(ev.id, 'xlsx');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || 'Export failed.');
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
        title: 'Excel Workbook Downloaded',
        description: `${ev.title} (${ev.registrationCount} registrants, 2 sheets).`,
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

  return (
    <div className="space-y-6">
      {/* KPI Bento Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Total Events</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">{events.length}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-[#4285F4]">
            <Calendar className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">All Registrations</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">{totalRegs}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
            <Users className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Total Checked In</p>
            <p className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">{totalPresent}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
            <UserCheck className="h-4 w-4" />
          </div>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Attendance Rate</p>
            <p className="mt-1 text-2xl font-bold text-amber-300 tabular-nums">{overallRate}%</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-300">
            <TrendingUp className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
          <Input
            placeholder="Find an event's registrant list..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 rounded-xl border-white/[0.1] bg-[#0B0B0D] pl-10 pr-9 text-sm text-white placeholder:text-white/30"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0B0B0D] p-1 w-fit">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'has_registrants', label: 'With Registrants' },
              { id: 'open', label: 'Open' },
              { id: 'closed', label: 'Closed' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors',
                filter === tab.id
                  ? 'bg-[#4285F4]/20 text-[#7AB0FF]'
                  : 'text-white/45 hover:text-white'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Event Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.08] bg-[#0B0B0D] py-16 px-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-white/35 mb-3">
            <Users className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-white/80">
            {search || filter !== 'all'
              ? 'No events match your current filter'
              : 'No events available yet'}
          </p>
          <p className="text-xs text-white/40 mt-1 mb-4">
            {search || filter !== 'all'
              ? 'Try clearing your search or switching status filters.'
              : 'Create your first event to start tracking registrants and check-ins.'}
          </p>
          {search || filter !== 'all' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('');
                setFilter('all');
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
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {pagination.paginatedItems.map((ev) => {
            const attendanceRate =
              ev.registrationCount > 0
                ? Math.round((ev.checkedInCount / ev.registrationCount) * 100)
                : 0;
            const thumb = ev.bannerImage || ev.listImage;
            let dateLabel = '';
            try {
              dateLabel = format(new Date(ev.date), 'PPP');
            } catch {
              dateLabel = ev.date;
            }

            return (
              <div
                key={ev.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0B0D] transition-all hover:border-white/20"
              >
                <div className="relative h-28 w-full overflow-hidden bg-zinc-900">
                  {thumb ? (
                    <Image src={thumb} alt={ev.title} fill className="object-cover opacity-75 group-hover:scale-[1.03] transition-transform duration-300" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#4285F4]/15 via-zinc-900 to-black text-white/20">
                      <Calendar className="h-8 w-8" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-black/40 to-transparent" />
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className={cn(
                        'rounded-full backdrop-blur-md text-[10px] font-semibold uppercase px-2 py-0.5',
                        ev.registrationOpen
                          ? 'border-emerald-500/30 bg-emerald-500/20 text-emerald-300'
                          : 'border-white/15 bg-black/50 text-white/60'
                      )}
                    >
                      {ev.registrationOpen ? 'Open' : 'Closed'}
                    </Badge>
                    <span className="rounded-full border border-white/10 bg-black/50 px-2 py-0.5 text-[10px] font-medium text-white/75 backdrop-blur-md">
                      {ev.category}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4 space-y-4">
                  <div>
                    <h3 className="text-base font-semibold text-white line-clamp-1">{ev.title}</h3>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/45">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-[#4285F4]" />
                        {dateLabel}
                      </span>
                      {ev.venue && (
                        <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                          <MapPin className="h-3 w-3 text-rose-400" />
                          {ev.venue}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Stats bar */}
                  <div className="rounded-xl border border-white/[0.06] bg-[#050507] p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/50">Registrants</span>
                      <span className="font-semibold text-white tabular-nums">
                        {ev.registrationCount}
                        {ev.registrationLimit > 0 ? ` / ${ev.registrationLimit}` : ''}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${attendanceRate}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-white/45">
                      <span>{ev.checkedInCount} checked in</span>
                      <span className="font-semibold text-emerald-400 tabular-nums">{attendanceRate}%</span>
                    </div>
                  </div>

                  <div className="mt-auto flex items-center gap-2 pt-1">
                    <Button
                      asChild
                      className="h-9 flex-1 rounded-xl bg-[#4285F4] text-xs font-semibold text-white hover:bg-[#3367D6]"
                    >
                      <Link href={`/admin/events/${ev.id}`}>
                        Open List
                        <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={exportingId === ev.id}
                      onClick={() => handleExport(ev)}
                      title="Download 2-sheet Excel workbook"
                      className="h-9 rounded-xl border-white/10 bg-white/[0.03] px-3 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/15 hover:border-emerald-500/30"
                    >
                      {exportingId === ev.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" />
                          .xlsx
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <BentoPagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        pageSizeOptions={[6, 9, 12, 24]}
        itemLabel="events"
      />
    </div>
  );
}
