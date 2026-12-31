'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Calendar,
  CalendarCheck,
  Clock,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Image } from '@/components/image';
import { cn } from '@/lib/utils';
import { BentoPagination, usePagination } from '@/components/ui/bento-pagination';
import type { ProfileActivityResult, ProfileEventItem } from '@/app/actions/profile-actions';

interface ProfileEventShowcaseProps {
  activity: ProfileActivityResult;
  isOwner?: boolean;
  defaultTab?: 'all' | 'attended' | 'upcoming' | 'missed';
}

function formatEventDate(iso: string): string {
  if (!iso) return 'Date TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function StatusPill({ status }: { status: ProfileEventItem['status'] }) {
  if (status === 'attended') {
    return (
      <Badge
        variant="outline"
        className="rounded-full border-emerald-500/30 bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold px-2.5 py-0.5 gap-1"
      >
        <CalendarCheck className="h-3 w-3" />
        Attended
      </Badge>
    );
  }
  if (status === 'upcoming') {
    return (
      <Badge
        variant="outline"
        className="rounded-full border-[#4285F4]/30 bg-[#4285F4]/15 text-[#8AB4F8] text-[10px] font-semibold px-2.5 py-0.5"
      >
        Upcoming
      </Badge>
    );
  }
  if (status === 'missed') {
    return (
      <Badge
        variant="outline"
        className="rounded-full border-white/10 bg-white/[0.04] text-white/45 text-[10px] font-semibold px-2.5 py-0.5"
      >
        Not Checked In
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="rounded-full border-amber-500/25 bg-amber-500/10 text-amber-300 text-[10px] font-semibold px-2.5 py-0.5"
    >
      Registered
    </Badge>
  );
}

export function ProfileEventShowcase({
  activity,
  isOwner = false,
  defaultTab = 'all',
}: ProfileEventShowcaseProps) {
  const [statusTab, setStatusTab] = useState<'all' | 'attended' | 'upcoming' | 'missed'>(defaultTab);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const { events, stats, categoryBreakdown } = activity;

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusTab === 'attended' && !ev.checkedIn) return false;
      if (statusTab === 'upcoming' && ev.status !== 'upcoming') return false;
      if (statusTab === 'missed' && ev.status !== 'missed') return false;
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        ev.eventTitle.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q)
      );
    });
  }, [events, statusTab, categoryFilter, search]);

  const pagination = usePagination(
    filteredEvents,
    6,
    `${statusTab}|${categoryFilter}|${search}`
  );

  const maxCategoryCount = categoryBreakdown[0]?.count || 1;

  return (
    <div className="space-y-5">
      {/* Category Breakdown Bars */}
      {categoryBreakdown.length > 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-[#050507] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/45">
              Participation by Track
            </span>
            <span className="text-[11px] text-white/40 tabular-nums">
              {stats.categoriesCount} {stats.categoriesCount === 1 ? 'track' : 'tracks'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categoryBreakdown.slice(0, 6).map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => setCategoryFilter(categoryFilter === cat.name ? 'all' : cat.name)}
                className={cn(
                  'rounded-xl border p-3 text-left transition-all',
                  categoryFilter === cat.name
                    ? 'border-[#4285F4]/40 bg-[#4285F4]/10'
                    : 'border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14]'
                )}
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-white truncate">{cat.name}</span>
                  <span className="text-white/50 tabular-nums text-[11px]">
                    {cat.attended}/{cat.count} attended
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4285F4] to-emerald-400 transition-all"
                    style={{ width: `${Math.round((cat.count / maxCategoryCount) * 100)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#050507] p-1 overflow-x-auto w-full md:w-auto">
          {(
            [
              { id: 'all', label: 'All', count: stats.totalRegistered },
              { id: 'attended', label: 'Attended', count: stats.attended },
              { id: 'upcoming', label: 'Upcoming', count: stats.upcoming },
              { id: 'missed', label: 'Past', count: stats.missed },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all',
                statusTab === tab.id
                  ? 'bg-[#4285F4]/15 text-[#8AB4F8] shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)]'
                  : 'text-white/50 hover:text-white/85'
              )}
            >
              {tab.label}
              <span className="text-[10px] opacity-70 tabular-nums">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {categoryFilter !== 'all' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCategoryFilter('all')}
              className="h-9 rounded-xl border-[#4285F4]/30 bg-[#4285F4]/10 text-[#8AB4F8] text-xs px-2.5"
            >
              {categoryFilter}
              <X className="ml-1 h-3 w-3" />
            </Button>
          )}
          <div className="relative flex-1 md:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-white/35" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events..."
              className="h-9 rounded-xl border-white/[0.1] bg-[#050507] pl-9 pr-8 text-xs text-white placeholder:text-white/30"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Event Cards */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.08] bg-[#050507] py-14 px-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-white/35 mb-3">
            <Sparkles className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-white/80">
            {events.length === 0
              ? isOwner
                ? "You haven't registered for any events yet"
                : 'No event history yet'
              : 'No events match this filter'}
          </p>
          <p className="text-xs text-white/40 mt-1 mb-4">
            {events.length === 0
              ? isOwner
                ? 'Explore upcoming workshops, hackathons, and talks to earn badges and coins.'
                : 'Attended and upcoming events will appear here once they join sessions.'
              : 'Try switching status tabs or clearing your search query.'}
          </p>
          {events.length === 0 && isOwner ? (
            <Button
              asChild
              size="sm"
              className="rounded-xl bg-[#4285F4] text-white hover:bg-[#3367D6]"
            >
              <Link href="/events">Explore Events</Link>
            </Button>
          ) : events.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setStatusTab('all');
                setCategoryFilter('all');
                setSearch('');
              }}
              className="rounded-xl border-white/[0.1] bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.08]"
            >
              Reset Filters
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pagination.paginatedItems.map((ev) => (
            <Link
              key={ev.eventId}
              href={`/events/${ev.eventId}`}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#050507] transition-all hover:border-white/[0.2] hover:-translate-y-0.5"
            >
              <div className="relative h-28 w-full overflow-hidden bg-zinc-900">
                {ev.bannerImage ? (
                  <Image
                    src={ev.bannerImage}
                    alt={ev.eventTitle}
                    fill
                    className="object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#4285F4]/20 via-zinc-900 to-emerald-500/10">
                    <Calendar className="h-8 w-8 text-white/20" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-black/35 to-transparent" />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="rounded-full border border-white/15 bg-black/60 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-medium text-white/85">
                    {ev.category}
                  </span>
                </div>
                <div className="absolute top-3 right-3">
                  <StatusPill status={ev.status} />
                </div>
              </div>

              <div className="flex flex-1 flex-col p-4 gap-3">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold text-white group-hover:text-[#8AB4F8] transition-colors line-clamp-1">
                    {ev.eventTitle}
                  </h4>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-white/30 group-hover:text-[#8AB4F8] transition-colors" />
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-white/50">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3 w-3 text-[#669DF6]" />
                    {formatEventDate(ev.eventDate)}
                  </span>
                  {ev.eventTime && (
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3 w-3 text-emerald-400" />
                      {ev.eventTime}
                    </span>
                  )}
                  {ev.venue && (
                    <span className="inline-flex items-center gap-1.5 truncate max-w-[200px]">
                      <MapPin className="h-3 w-3 text-rose-400" />
                      {ev.venue}
                    </span>
                  )}
                </div>

                {ev.checkedIn && ev.checkedInAt && (
                  <p className="mt-auto pt-2 border-t border-white/[0.06] text-[10px] text-emerald-400/90 font-medium">
                    Verified attendance · {formatEventDate(ev.checkedInAt)}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      <BentoPagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        pageSizeOptions={[4, 6, 12, 24]}
        itemLabel="events"
      />
    </div>
  );
}
