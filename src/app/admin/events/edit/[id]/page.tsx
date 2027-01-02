import { getEventById } from "@/lib/go-client";
import { EventForm } from "@/components/event-form";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ExternalLink, Sparkles, Users } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export const revalidate = 0;

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
    const resolvedParams = await params;
    const headersList = await headers();
    const userRole = headersList.get('X-User-Role');

    if (userRole !== 'super_admin' && userRole !== 'admin' && userRole !== 'event_admin') {
        redirect('/admin');
    }

    const { event, error } = await getEventById(resolvedParams.id);

    if (error || !event) {
        notFound();
    }

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="min-w-0">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#669DF6] mb-2">
                        <Sparkles className="h-3 w-3" />
                        Edit Event
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white truncate">
                        {event.title}
                    </h1>
                    <p className="text-xs sm:text-sm text-white/45 mt-1">
                        Update event details, schedule, media, and registration controls.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] px-3.5 text-xs font-medium text-white/80 hover:bg-white/[0.06] hover:text-white"
                    >
                        <Link href={`/events/${event.id}`} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                            Public Page
                        </Link>
                    </Button>
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-xl border-[#4285F4]/30 bg-[#4285F4]/10 px-3.5 text-xs font-medium text-[#8AB4F8] hover:bg-[#4285F4]/20 hover:text-white"
                    >
                        <Link href={`/admin/events/${event.id}`}>
                            <Users className="mr-1.5 h-3.5 w-3.5" />
                            Registrants
                        </Link>
                    </Button>
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] px-3.5 text-xs font-medium text-white/85 hover:bg-white/[0.06] hover:text-white"
                    >
                        <Link href="/admin/events">
                            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                            Back to Events
                        </Link>
                    </Button>
                </div>
            </div>

            <EventForm event={event} />
        </div>
    );
}
