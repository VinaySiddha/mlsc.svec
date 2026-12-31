import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { ArrowLeft, PlusCircle, Sparkles } from 'lucide-react';
import { getEventsWithStats } from '@/app/actions/admin-hub-actions';
import { Button } from '@/components/ui/button';
import { RegistrationsHubClient } from '@/components/admin/events/registrations-hub-client';

export const dynamic = 'force-dynamic';

export default async function EventRegistrationsHubPage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  if (userRole !== 'super_admin' && userRole !== 'admin' && userRole !== 'event_admin') {
    redirect('/admin');
  }

  const { events, error } = await getEventsWithStats();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#669DF6] mb-2">
            <Sparkles className="h-3 w-3" />
            Registrations & Exports
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Registrations Hub
          </h1>
          <p className="text-xs sm:text-sm text-white/45 mt-1">
            Pick any event to view attendees, scan QR check-ins, or export its Excel workbook.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] px-3.5 text-xs font-medium text-white/80 hover:bg-white/[0.06] hover:text-white"
          >
            <Link href="/admin/events">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
              All Events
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

      {error ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
          Error loading registrations hub: {error}
        </div>
      ) : (
        <RegistrationsHubClient events={events} />
      )}
    </div>
  );
}
