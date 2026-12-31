import { EventForm } from "@/components/event-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ClipboardList, Sparkles } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function NewEventPage() {
    const headersList = await headers();
    const userRole = headersList.get('X-User-Role');

    if (userRole !== 'super_admin' && userRole !== 'admin' && userRole !== 'event_admin') {
        redirect('/admin');
    }

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#669DF6] mb-2">
                        <Sparkles className="h-3 w-3" />
                        Event Builder
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                        Create New Event
                    </h1>
                    <p className="text-xs sm:text-sm text-white/45 mt-1">
                        Configure event details, schedule, media, speakers, and registration limits.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                    <Badge
                        variant="outline"
                        className="hidden md:inline-flex gap-1.5 px-3 py-1.5 bg-[#0B0B0D] border-white/[0.08] rounded-full text-xs font-medium text-white/60"
                    >
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                        Required fields marked
                    </Badge>
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-xl border-white/[0.1] bg-[#0B0B0D] px-3.5 text-xs font-medium text-white/80 hover:bg-white/[0.06] hover:text-white"
                    >
                        <Link href="/admin/events/registrations">
                            <ClipboardList className="mr-1.5 h-3.5 w-3.5 text-[#669DF6]" />
                            Registrations Hub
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

            <EventForm />
        </div>
    );
}
