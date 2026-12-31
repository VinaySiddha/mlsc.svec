import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  PlusCircle,
  ClipboardList,
  Calendar,
  Users,
  UserCheck,
  Radio,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { getEventsWithStats } from '@/app/actions/admin-hub-actions';
import { EventsTable } from '@/components/events-table';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function EventsPage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  if (userRole !== 'super_admin' && userRole !== 'admin' && userRole !== 'event_admin') {
    redirect('/admin');
  }

  const { events, error } = await getEventsWithStats();

  const totalRegistrations = events.reduce((acc, e) => acc + e.registrationCount, 0);
  const totalCheckedIn = events.reduce((acc, e) => acc + e.checkedInCount, 0);
  const openEvents = events.filter((e) => e.registrationOpen).length;
  const checkInRate =
    totalRegistrations > 0 ? Math.round((totalCheckedIn / totalRegistrations) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#669DF6] mb-2">
            <Sparkles className="h-3 w-3" />
            Events Directory
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Manage Events
          </h1>
          <p className="text-xs sm:text-sm text-white/45 mt-1">
            Create events, open registrant lists, and export 2-sheet Excel workbooks.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] px-3.5 text-xs font-medium text-white/80 hover:bg-white/[0.06] hover:text-white"
          >
            <Link href="/events" target="_blank" rel="noopener noreferrer">
              <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
              Public Events
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] px-3.5 text-xs font-medium text-white/85 hover:bg-white/[0.06] hover:text-white"
          >
            <Link href="/admin/events/registrations">
              <ClipboardList className="mr-1.5 h-3.5 w-3.5 text-[#669DF6]" />
              Registrations Hub
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            className="h-9 rounded-xl bg-[#4285F4] px-4 text-xs font-semibold text-white hover:bg-[#3367D6]"
          >
            <Link href="/admin/events/new">
              <PlusCircle className="mr-1.5 h-3.5 w-3.5" />
              Create Event
            </Link>
          </Button>
        </div>
      </div>

      {/* Bento KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-white/45">Total Events</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {events.length}
            </p>
            <p className="mt-1 text-[11px] text-white/35">All published & past</p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]">
            <Calendar className="h-4 w-4" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-white/45">Open Now</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-emerald-400 tabular-nums">
              {openEvents}
            </p>
            <p className="mt-1 text-[11px] text-white/35">
              {events.length - openEvents} closed
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
            <Radio className="h-4 w-4" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-white/45">Total Registrants</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {totalRegistrations}
            </p>
            <p className="mt-1 text-[11px] text-white/35">Across all events</p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
            <Users className="h-4 w-4" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-white/45">Checked In</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-amber-300 tabular-nums">
              {totalCheckedIn}
            </p>
            <p className="mt-1 text-[11px] text-white/35 tabular-nums">
              {checkInRate}% overall rate
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-300">
            <UserCheck className="h-4 w-4" />
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
          Error loading events: {error}
        </div>
      ) : (
        <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-white">All Events</h2>
                <p className="text-xs text-white/45">
                  Search, filter by registration status, manage attendees, or download workbooks.
                </p>
              </div>
            </div>
            <span className="text-[11px] text-white/40 font-medium tabular-nums">
              {events.length} {events.length === 1 ? 'event' : 'events'}
            </span>
          </div>
          <div className="p-5 sm:p-6">
            <EventsTable events={events} />
          </div>
        </section>
      )}
    </div>
  );
}
