import { getInterviewAnalyticsData } from "@/lib/go-client";
import { AdminDashboardAnalytics } from "@/components/admin-dashboard-analytics";
import { MLSCLogo } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Users } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

// Make this page dynamic to prevent build-time Firestore access errors
export const dynamic = 'force-dynamic';

export default async function InterviewAnalyticsPage() {
  const headersList = await headers();
  const userRole = headersList.get('X-User-Role');

  if (userRole !== 'super_admin') {
    redirect('/admin');
  }

  const analyticsData = await getInterviewAnalyticsData();

  if ('error' in analyticsData) {
      return (
        <div className="flex flex-col min-h-screen">
         <header className="py-4 px-4 sm:px-6 md:px-8 border-b sticky top-0 bg-background/80 backdrop-blur-sm z-10">
            <div className="container mx-auto flex items-center justify-between gap-4">
              <Link href="/admin" className="flex items-center gap-4">
                <MLSCLogo className="h-10 w-10 text-primary" />
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  Interview Analytics
                </h1>
              </Link>
              <Button asChild variant="glass">
                <Link href="/admin">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Dashboard
                </Link>
              </Button>
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6 md:p-8">
            <div className="container mx-auto space-y-8">
                <Card className="glass-card">
                  <CardHeader>
                    <CardTitle>Error</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-destructive">
                      {analyticsData.error || "Could not load interview analytics data."}
                    </p>
                  </CardContent>
                </Card>
            </div>
          </main>
        </div>
      );
  }

  return (
    <div className="flex flex-col min-h-screen">
      <header className="py-4 px-4 sm:px-6 md:px-8 border-b sticky top-0 bg-background/80 backdrop-blur-sm z-10">
        <div className="container mx-auto flex items-center justify-between gap-4">
          <Link href="/admin" className="flex items-center gap-4">
            <MLSCLogo className="h-10 w-10 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Interview Analytics
            </h1>
          </Link>
          <Button asChild variant="glass">
            <Link href="/admin">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
        </div>
      </header>
      <main className="flex-1 p-4 sm:p-6 md:p-8">
        <div className="container mx-auto space-y-8">
            <div className="flex justify-end">
                <Button asChild variant="glass">
                    <Link href="/admin/applications?attendedOnly=true">
                        <Users className="mr-2 h-4 w-4" />
                        View Interviewed Applications
                    </Link>
                </Button>
            </div>
           <AdminDashboardAnalytics data={analyticsData.analytics} />
        </div>
      </main>
    </div>
  );
}
