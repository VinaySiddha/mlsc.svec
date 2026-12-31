'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Calendar,
  Users,
  LayoutDashboard,
  BarChart3,
  Briefcase,
  Coins,
  Shield,
  PlusCircle,
  ClipboardList,
  ArrowRight,
  Loader2,
  Settings,
  Activity,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getCommandPaletteData, type CommandPaletteData } from '@/app/actions/admin-hub-actions';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userRole: string;
}

interface NavEntry {
  id: string;
  label: string;
  hint: string;
  href: string;
  icon: React.ElementType;
  group: string;
}

export function CommandPalette({ open, onOpenChange, userRole }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [data, setData] = useState<CommandPaletteData>({ events: [], users: [] });
  const [loading, setLoading] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);

  const isFullAdmin = userRole === 'super_admin' || userRole === 'admin';
  const canSeeEvents = isFullAdmin || userRole === 'event_admin';

  // Ctrl+K / Cmd+K global shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open && !loadedOnce) {
      setLoading(true);
      getCommandPaletteData()
        .then((res) => {
          setData(res);
          setLoadedOnce(true);
        })
        .finally(() => setLoading(false));
    }
    if (!open) {
      setQuery('');
    }
  }, [open, loadedOnce]);

  const staticPages: NavEntry[] = useMemo(() => {
    const items: NavEntry[] = [
      { id: 'dash', label: 'Dashboard', hint: 'Overview', href: '/admin', icon: LayoutDashboard, group: 'Pages' },
    ];
    if (canSeeEvents) {
      items.push(
        { id: 'ev-all', label: 'All Events', hint: 'Manage events', href: '/admin/events', icon: Calendar, group: 'Pages' },
        { id: 'ev-reg', label: 'Registrations Hub', hint: 'Browse attendee lists & export Excel', href: '/admin/events/registrations', icon: ClipboardList, group: 'Pages' },
        { id: 'ev-new', label: 'Create New Event', hint: 'New event form', href: '/admin/events/new', icon: PlusCircle, group: 'Pages' }
      );
    }
    items.push({ id: 'apps', label: 'Applications', hint: 'Hiring pipeline', href: '/admin/applications', icon: Briefcase, group: 'Pages' });
    if (isFullAdmin) {
      items.push(
        { id: 'analytics', label: 'Analytics', hint: 'Metrics & reports', href: '/admin/analytics', icon: BarChart3, group: 'Pages' },
        { id: 'users', label: 'Users & RBAC', hint: 'Roles & profiles', href: '/admin/users', icon: Shield, group: 'Pages' },
        { id: 'team', label: 'Team', hint: 'Chapter members', href: '/admin/team', icon: Users, group: 'Pages' },
        { id: 'payments', label: 'Payments', hint: 'Overview & ledger', href: '/admin/payments', icon: Coins, group: 'Pages' },
        { id: 'ops', label: 'Operations Center', hint: 'Logs, errors & moderation', href: '/admin/operations/activity', icon: Activity, group: 'Pages' },
        { id: 'home-cfg', label: 'Home Page Config', hint: 'Platform tools', href: '/admin/home', icon: Settings, group: 'Pages' }
      );
    }
    return items;
  }, [canSeeEvents, isFullAdmin]);

  const q = query.trim().toLowerCase();

  const matchedPages = useMemo(
    () => staticPages.filter((p) => !q || p.label.toLowerCase().includes(q) || p.hint.toLowerCase().includes(q)),
    [staticPages, q]
  );

  const matchedEvents = useMemo(
    () =>
      data.events
        .filter((e) => !q || e.title.toLowerCase().includes(q) || e.category.toLowerCase().includes(q))
        .slice(0, 6),
    [data.events, q]
  );

  const matchedUsers = useMemo(
    () =>
      data.users
        .filter(
          (u) =>
            !q ||
            u.name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            (u.rollNo && u.rollNo.toLowerCase().includes(q))
        )
        .slice(0, 6),
    [data.users, q]
  );

  const navigate = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const hasResults = matchedPages.length > 0 || matchedEvents.length > 0 || matchedUsers.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl p-0 gap-0 overflow-hidden rounded-2xl border border-white/10 bg-[#0B0B0D] text-white shadow-2xl">
        <DialogTitle className="sr-only">Command Palette Search</DialogTitle>
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
          <Search className="h-4 w-4 text-white/40 shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to pages, events, registrations, or users..."
            className="h-8 border-0 bg-transparent px-0 text-sm text-white placeholder:text-white/35 focus-visible:ring-0"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-[#4285F4] shrink-0" />}
          <kbd className="hidden sm:inline-flex rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-white/40">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {!hasResults && !loading && (
            <div className="py-10 text-center text-xs text-white/40">
              No matching pages, events, or users found.
            </div>
          )}

          {matchedPages.length > 0 && (
            <div>
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
                Quick Navigation
              </p>
              <div className="space-y-0.5">
                {matchedPages.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.href)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm text-white/80 hover:bg-white/[0.06] hover:text-white transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <item.icon className="h-4 w-4 text-[#4285F4] shrink-0" />
                      <span className="font-medium truncate">{item.label}</span>
                      <span className="text-xs text-white/35 truncate hidden sm:inline">{item.hint}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-white/25 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedEvents.length > 0 && (
            <div>
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
                Event Registrations
              </p>
              <div className="space-y-0.5">
                {matchedEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => navigate(`/admin/events/${ev.id}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm text-white/80 hover:bg-white/[0.06] hover:text-white transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Calendar className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span className="font-medium truncate">{ev.title}</span>
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/50">
                        {ev.category}
                      </span>
                    </span>
                    <span className="text-[11px] text-white/35 shrink-0">Registrants</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedUsers.length > 0 && (
            <div>
              <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">
                Users
              </p>
              <div className="space-y-0.5">
                {matchedUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => navigate(`/admin/users/${encodeURIComponent(u.id)}`)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm text-white/80 hover:bg-white/[0.06] hover:text-white transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Users className="h-4 w-4 text-amber-400 shrink-0" />
                      <span className="font-medium truncate">{u.name}</span>
                      <span className="text-xs text-white/35 truncate">{u.email}</span>
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] uppercase text-white/50 shrink-0">
                      {u.role.replace('_', ' ')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
