import { EventForm } from "@/components/event-form";
import { MLSCLogo } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function NewEventPage() {
    const headersList = await headers();
    const userRole = headersList.get('X-User-Role');

    if (userRole !== 'super_admin' && userRole !== 'event_admin') {
        redirect('/admin');
    }

    return (
        <div className="flex flex-col min-h-screen bg-black">
            <header className="py-4 px-4 sm:px-6 md:px-8 border-b border-white/[0.08] sticky top-0 bg-black/80 backdrop-blur-xl z-20">
                <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                        <MLSCLogo className="h-9 w-9 text-primary" />
                        <div>
                            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white leading-none">
                                Create New Event
                            </h1>
                            <p className="text-xs text-white/45 mt-1">
                                Configure event details, schedule, media, and registration settings.
                            </p>
                        </div>
                    </div>
                    <Button asChild variant="glass" size="sm">
                        <Link href="/admin/events">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back to Events
                        </Link>
                    </Button>
                </div>
            </header>
            <main className="flex-1 p-4 sm:p-6 md:p-8">
                <div className="max-w-7xl mx-auto">
                    <EventForm />
                </div>
            </main>
        </div>
    );
}
