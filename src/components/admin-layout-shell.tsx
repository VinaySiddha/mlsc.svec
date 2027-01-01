'use client';

import React, { useState, useEffect, useRef, useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, Search, ArrowLeft, Megaphone, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import { AppSidebar } from './app-sidebar';
import { CommandPalette } from '@/components/admin/command-palette';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Separator } from '@/components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import { ROLE_LABELS, type Role } from '@/lib/roles';

interface AdminLayoutShellProps {
  children: React.ReactNode;
  userRole: string;
  username: string;
  userEmail?: string;
  panelDomain?: string;
  adminChapter?: string;
  chapters?: string[];
}

const BREADCRUMB_LABELS: Record<string, string> = {
  admin: 'Admin',
  applications: 'Applications',
  application: 'Application',
  attendance: 'Attendance Tracker',
  'hiring-settings': 'Hiring Settings',
  deadline: 'Deadline',
  events: 'Events',
  registrations: 'Registrations Hub',
  team: 'Team',
  analytics: 'Analytics',
  payments: 'Payments',
  ledger: 'Donation Ledger',
  users: 'Users',
  operations: 'Operations Center',
  logs: 'Unified Logs',
  activity: 'System Activity',
  errors: 'Error Reports',
  bugs: 'Bug Feedback',
  moderation: 'Community Flags',
  contributors: 'Contributors',
  'pull-requests': 'Pull Requests',
  'ats-payments': 'ATS Payments',
  notifications: 'Announcements',
  'bulk-update': 'Bulk Update',
  'internal-registration': 'Internal Registration',
  quizzes: 'Quiz Manager',
  community: 'Community',
  home: 'Home Page Config',
  new: 'Create New',
  edit: 'Edit',
};

export function AdminLayoutShell({
  children,
  userRole,
  username,
  userEmail,
  panelDomain,
  adminChapter = '3.0',
  chapters = ['3.0', '4.0'],
}: AdminLayoutShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [commandOpen, setCommandOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);

  const handleRefresh = () => {
    startRefresh(() => {
      router.refresh();
    });
  };

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.add('dark');
    root.classList.remove('light');
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const roleLabel = ROLE_LABELS[userRole as Role] || userRole;
  const pathParts = pathname.split('/').filter(Boolean);
  const isApplicationDetail = pathname.startsWith('/admin/application/');

  if (isApplicationDetail) {
    return (
      <div className="min-h-screen bg-[#050507] text-white selection:bg-[#4285F4]/30 flex flex-col admin-bento-scope">
        <header className="sticky top-0 z-50 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#070709]/90 backdrop-blur-xl px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/applications"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-white/80 hover:text-white transition-all text-xs font-medium"
            >
              <ArrowLeft className="size-3.5" />
              <span>Back to Applications</span>
            </Link>
            <div className="h-4 w-px bg-white/10 hidden sm:block" />
            <span className="text-xs font-medium text-white/45 hidden sm:inline">
              Applicant Details & AI Copilot
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh page data"
              aria-label="Refresh page data"
              className="h-8 w-8 rounded-xl text-white/55 hover:bg-white/[0.06] hover:text-white disabled:opacity-70"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#4285F4]/10 border border-[#4285F4]/25 text-[#7AB0FF]">
              Chapter {adminChapter}
            </span>
            <span className="text-[11px] text-white/50 bg-white/[0.04] px-2.5 py-1 rounded-full border border-white/[0.06] hidden sm:inline-block">
              {username} · {roleLabel}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto animate-admin-enter" key={pathname}>
          {children}
        </main>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar
        userRole={userRole}
        username={username}
        userEmail={userEmail}
        panelDomain={panelDomain}
        adminChapter={adminChapter}
        chapters={chapters}
      />

      <SidebarInset className="flex flex-col min-h-screen bg-[#050507] text-white overflow-x-hidden admin-bento-scope">
        <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#070709]/85 backdrop-blur-xl px-4">
          <div className="flex items-center gap-2 min-w-0">
            <SidebarTrigger className="-ml-1 text-white/55 hover:bg-white/[0.06] hover:text-white rounded-lg" />
            <Separator
              orientation="vertical"
              className="mx-1 data-[orientation=vertical]:h-4 bg-white/10"
            />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex items-center gap-1.5 flex-nowrap overflow-hidden">
                <BreadcrumbItem className="hidden sm:block shrink-0">
                  <BreadcrumbLink
                    href="/admin"
                    className="text-xs font-medium text-white/45 hover:text-white transition-colors"
                  >
                    Admin
                  </BreadcrumbLink>
                </BreadcrumbItem>
                {pathParts.length > 1 && (
                  <BreadcrumbSeparator className="hidden sm:block text-white/20 shrink-0" />
                )}
                {pathParts.slice(1).map((part, index, arr) => {
                  const isLast = index === arr.length - 1;
                  const label =
                    BREADCRUMB_LABELS[part] ||
                    (part.length > 18 ? `${part.slice(0, 14)}…` : decodeURIComponent(part));
                  const intermediatePath = '/admin/' + pathParts.slice(1, index + 2).join('/');

                  return (
                    <React.Fragment key={`${part}-${index}`}>
                      <BreadcrumbItem className="min-w-0">
                        {isLast ? (
                          <BreadcrumbPage className="text-xs font-semibold text-white truncate">
                            {label}
                          </BreadcrumbPage>
                        ) : (
                          <BreadcrumbLink
                            href={intermediatePath}
                            className="text-xs font-medium text-white/45 hover:text-white transition-colors truncate"
                          >
                            {label}
                          </BreadcrumbLink>
                        )}
                      </BreadcrumbItem>
                      {!isLast && <BreadcrumbSeparator className="text-white/20 shrink-0" />}
                    </React.Fragment>
                  );
                })}
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden md:flex items-center gap-2 h-8 w-52 lg:w-64 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-white/45 hover:bg-white/[0.06] hover:text-white/75 transition-colors"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1 text-left truncate">Quick jump...</span>
              <kbd className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-white/40">
                Ctrl K
              </kbd>
            </button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command search"
              className="md:hidden h-8 w-8 rounded-xl text-white/55 hover:bg-white/[0.06] hover:text-white"
            >
              <Search className="h-4 w-4" />
            </Button>

            <span className="hidden sm:inline-flex items-center rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#7AB0FF]">
              Ch. {adminChapter}
            </span>

            <Button
              variant="ghost"
              size="icon"
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh page data"
              aria-label="Refresh page data"
              className="h-8 w-8 rounded-xl text-white/55 hover:bg-white/[0.06] hover:text-white disabled:opacity-70"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>

            <div className="relative" ref={notificationsRef}>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Announcements & notifications"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                className="relative h-8 w-8 rounded-xl text-white/55 hover:bg-white/[0.06] hover:text-white"
              >
                <Bell className="h-4 w-4" />
              </Button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-white/10 bg-[#0B0B0D] p-3 shadow-2xl z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                    <span className="text-xs font-semibold text-white">Quick Links</span>
                    <span className="text-[10px] text-white/40">{roleLabel}</span>
                  </div>
                  <div className="pt-2 space-y-1">
                    <Link
                      href="/admin/notifications"
                      onClick={() => setNotificationsOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs text-white/75 hover:bg-white/[0.06] hover:text-white transition-colors"
                    >
                      <Megaphone className="h-3.5 w-3.5 text-[#4285F4]" />
                      Manage Announcement Ticker
                    </Link>
                    <Link
                      href="/admin/operations/logs"
                      onClick={() => setNotificationsOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs text-white/75 hover:bg-white/[0.06] hover:text-white transition-colors"
                    >
                      <Bell className="h-3.5 w-3.5 text-emerald-400" />
                      View Unified Logs
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-[1600px] w-full mx-auto">
          <div key={pathname} className="animate-admin-enter">
            {children}
          </div>
        </main>
      </SidebarInset>

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        userRole={userRole}
      />
    </SidebarProvider>
  );
}
