'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BrainCircuit,
  Bug,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  Clock,
  Coins,
  CreditCard,
  FilePlus2,
  FileText,
  Flag,
  GitPullRequest,
  Globe,
  LayoutTemplate,
  Megaphone,
  MessageSquare,
  ReceiptText,
  ScrollText,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ROLES } from '@/lib/roles';

interface Milestone {
  name: string;
  status: 'completed' | 'active' | 'planned';
  date: string;
  desc: string;
}

interface DashboardClientProps {
  userRole: string;
  panelDomain?: string;
  adminChapter: string;
  totalApps: number;
  totalTeamSize: number;
  hiredApps: number;
  pendingApps: number;
  isHiringOpen: boolean;
  recentApplications: any[];
  roadmap: {
    title: string;
    desc: string;
    color: string;
    textColor: string;
    borderColor: string;
    milestones: Milestone[];
  };
  totalDonationsAmount: number;
  paidDonationsCount: number;
  pendingDonationsCount: number;
  recentDonations: any[];
  applications: any[];
}

interface HubOption {
  title: string;
  description: string;
  href: string;
  icon: React.ElementType;
  tone: string;
  badge?: string;
  external?: boolean;
}

interface HubGroup {
  id: string;
  title: string;
  description: string;
  options: HubOption[];
}

export function AdminDashboardClient({
  userRole,
  panelDomain,
  adminChapter,
  totalApps,
  totalTeamSize,
  hiredApps,
  pendingApps,
  isHiringOpen,
  totalDonationsAmount,
  pendingDonationsCount,
}: DashboardClientProps) {
  const [search, setSearch] = useState('');

  const isFullAdmin = userRole === ROLES.SUPER_ADMIN || userRole === 'admin';
  const canSeeEvents =
    userRole === ROLES.SUPER_ADMIN || userRole === 'admin' || userRole === ROLES.EVENT_ADMIN;
  const canSeeContent =
    userRole === ROLES.SUPER_ADMIN ||
    userRole === 'admin' ||
    userRole === ROLES.COMMUNITY_MODERATOR;
  const canSeeApplications =
    userRole === ROLES.SUPER_ADMIN ||
    userRole === 'admin' ||
    userRole === 'panel' ||
    userRole === 'common_panel' ||
    userRole === 'view_only';

  const groups: HubGroup[] = useMemo(() => {
    const list: HubGroup[] = [];

    if (canSeeEvents) {
      list.push({
        id: 'events',
        title: 'Events & Registrations',
        description: 'Create events, track attendees, scan QR passes, and export Excel workbooks.',
        options: [
          {
            title: 'All Events',
            description: 'Browse, edit, search, and manage every chapter event.',
            href: '/admin/events',
            icon: CalendarDays,
            tone: 'border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]',
          },
          {
            title: 'Registrations Hub',
            description: 'View registrant lists and download 2-sheet .xlsx exports.',
            href: '/admin/events/registrations',
            icon: ClipboardList,
            tone: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
          },
          {
            title: 'Create Event',
            description: 'Publish a new workshop, hackathon, talk, or bootcamp.',
            href: '/admin/events/new',
            icon: CalendarPlus,
            tone: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300',
          },
          {
            title: 'Public Events Page',
            description: 'Preview how students see upcoming events live.',
            href: '/events',
            icon: Globe,
            tone: 'border-white/[0.1] bg-white/[0.04] text-white/75',
            external: true,
          },
        ],
      });
    }

    if (canSeeApplications) {
      const hiringOptions: HubOption[] = [
        {
          title: 'All Applications',
          description: 'Review candidate submissions, scores, and statuses.',
          href: '/admin/applications',
          icon: FileText,
          tone: 'border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]',
          badge: pendingApps > 0 ? `${pendingApps} pending` : undefined,
        },
        {
          title: 'Attendance Tracker',
          description: 'Mark interview check-ins and attendance live.',
          href: '/admin/attendance',
          icon: UserCheck,
          tone: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
        },
      ];

      if (isFullAdmin) {
        hiringOptions.push(
          {
            title: 'Recommended',
            description: 'Shortlisted and manually selected candidates.',
            href: '/admin/applications/recommended',
            icon: Star,
            tone: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
            badge: hiredApps > 0 ? `${hiredApps} hired` : undefined,
          },
          {
            title: 'Hiring Settings',
            description: 'Toggle hiring gate, seats, and cycle configuration.',
            href: '/admin/hiring-settings',
            icon: SlidersHorizontal,
            tone: 'border-violet-500/25 bg-violet-500/10 text-violet-300',
            badge: isHiringOpen ? 'Open' : 'Closed',
          },
          {
            title: 'Set Deadline',
            description: 'Schedule or update the application close deadline.',
            href: '/admin/deadline',
            icon: Clock,
            tone: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
          }
        );
      }

      list.push({
        id: 'applications',
        title: 'Hiring & Applications',
        description: 'Recruitment pipeline tools, interview tracking, and cycle settings.',
        options: hiringOptions,
      });
    }

    if (isFullAdmin || canSeeContent) {
      const peopleOptions: HubOption[] = [];
      if (isFullAdmin) {
        peopleOptions.push(
          {
            title: 'User Management',
            description: 'Manage accounts, roles, permissions, and profiles.',
            href: '/admin/users',
            icon: Shield,
            tone: 'border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]',
          },
          {
            title: 'Team Roster',
            description: 'Manage active chapter members and onboarding invites.',
            href: '/admin/team',
            icon: Users,
            tone: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
            badge: totalTeamSize > 0 ? `${totalTeamSize}` : undefined,
          },
          {
            title: 'Team Categories',
            description: 'Configure core, technical, and non-technical groups.',
            href: '/admin/team/categories',
            icon: Settings,
            tone: 'border-white/[0.1] bg-white/[0.04] text-white/75',
          }
        );
      }
      if (canSeeContent) {
        peopleOptions.push({
          title: 'Announcements',
          description: 'Broadcast updates and notifications to members.',
          href: '/admin/notifications',
          icon: Megaphone,
          tone: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
        });
      }
      if (isFullAdmin) {
        peopleOptions.push({
          title: 'Community',
          description: 'Oversee discussions, posts, and member engagement.',
          href: '/admin/community',
          icon: MessageSquare,
          tone: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300',
        });
      }

      list.push({
        id: 'people',
        title: 'People & Community',
        description: 'Roles, team roster, announcements, and community spaces.',
        options: peopleOptions,
      });
    }

    if (isFullAdmin) {
      list.push({
        id: 'finance',
        title: 'Finance & Payments',
        description: 'Track donations, payment receipts, approvals, and ATS records.',
        options: [
          {
            title: 'Payments Overview',
            description: 'Summary reports and payment configuration.',
            href: '/admin/payments',
            icon: Wallet,
            tone: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
            badge: `₹${totalDonationsAmount.toLocaleString('en-IN')}`,
          },
          {
            title: 'Donation Ledger',
            description: 'Inspect all cleared and pending donation transactions.',
            href: '/admin/payments/ledger',
            icon: ReceiptText,
            tone: 'border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]',
            badge: pendingDonationsCount > 0 ? `${pendingDonationsCount} pending` : undefined,
          },
          {
            title: 'Payment Approvals',
            description: 'Review and approve manual payment submissions.',
            href: '/admin/payments/approvals',
            icon: Coins,
            tone: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
          },
          {
            title: 'ATS Payments',
            description: 'Monitor ATS payment logs and statuses.',
            href: '/admin/operations/ats-payments',
            icon: CreditCard,
            tone: 'border-violet-500/25 bg-violet-500/10 text-violet-300',
          },
        ],
      });

      list.push({
        id: 'operations',
        title: 'Operations Center',
        description: 'Live audit logs, errors, bug feedback, moderation, and PR reviews.',
        options: [
          {
            title: 'System Activity',
            description: 'Real-time audit feed across admin actions.',
            href: '/admin/operations/activity',
            icon: ScrollText,
            tone: 'border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]',
          },
          {
            title: 'Error Reports',
            description: 'Diagnose client and server runtime exceptions.',
            href: '/admin/operations/errors',
            icon: AlertTriangle,
            tone: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
          },
          {
            title: 'Bug Feedback',
            description: 'Review bug reports submitted by users.',
            href: '/admin/operations/bugs',
            icon: Bug,
            tone: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
          },
          {
            title: 'Community Flags',
            description: 'Resolve flagged posts and moderation alerts.',
            href: '/admin/operations/moderation',
            icon: Flag,
            tone: 'border-orange-500/25 bg-orange-500/10 text-orange-300',
          },
          {
            title: 'Latest Users',
            description: 'Track newest signups and account activity.',
            href: '/admin/operations/users',
            icon: UserPlus,
            tone: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300',
          },
          {
            title: 'Contributor Requests',
            description: 'Approve new project contributor requests.',
            href: '/admin/operations/contributors',
            icon: Users,
            tone: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
          },
          {
            title: 'PR Merge Requests',
            description: 'Track pending pull request merge reviews.',
            href: '/admin/operations/pull-requests',
            icon: GitPullRequest,
            tone: 'border-violet-500/25 bg-violet-500/10 text-violet-300',
          },
          {
            title: 'Operations Home',
            description: 'Open the full operations center overview.',
            href: '/admin/operations',
            icon: Activity,
            tone: 'border-white/[0.1] bg-white/[0.04] text-white/75',
          },
        ],
      });

      list.push({
        id: 'tools',
        title: 'Platform Tools & Config',
        description: 'CMS controls, bulk utilities, internal registration, and quizzes.',
        options: [
          {
            title: 'Home Page Config',
            description: 'Manage hero slides, ambassadors, gallery, and chapters.',
            href: '/admin/home',
            icon: LayoutTemplate,
            tone: 'border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]',
          },
          {
            title: 'Quiz Manager',
            description: 'Create and manage interactive quizzes and prompts.',
            href: '/admin/quizzes',
            icon: BrainCircuit,
            tone: 'border-violet-500/25 bg-violet-500/10 text-violet-300',
          },
          {
            title: 'Bulk Update',
            description: 'Batch-update records and statuses quickly.',
            href: '/admin/bulk-update',
            icon: Upload,
            tone: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
          },
          {
            title: 'Internal Registration',
            description: 'Register team or internal participants directly.',
            href: '/admin/internal-registration',
            icon: FilePlus2,
            tone: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400',
          },
          ...(userRole === ROLES.SUPER_ADMIN
            ? [
                {
                  title: 'Hiring Analytics',
                  description: 'Open dedicated charts, funnels, and AI insights.',
                  href: '/admin/analytics',
                  icon: BarChart3,
                  tone: 'border-cyan-500/25 bg-cyan-500/10 text-cyan-300',
                },
              ]
            : []),
        ],
      });
    }

    return list;
  }, [
    canSeeEvents,
    canSeeApplications,
    canSeeContent,
    isFullAdmin,
    userRole,
    pendingApps,
    hiredApps,
    isHiringOpen,
    totalTeamSize,
    totalDonationsAmount,
    pendingDonationsCount,
  ]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((group) => ({
        ...group,
        options: group.options.filter(
          (opt) =>
            opt.title.toLowerCase().includes(q) ||
            opt.description.toLowerCase().includes(q) ||
            group.title.toLowerCase().includes(q)
        ),
      }))
      .filter((group) => group.options.length > 0);
  }, [groups, search]);

  const totalOptionsCount = groups.reduce((acc, g) => acc + g.options.length, 0);

  return (
    <div className="space-y-6 text-white">
      {/* ── Header + Live Filter ── */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#669DF6] mb-2">
            <Sparkles className="h-3 w-3" />
            All Admin Options · Chapter {adminChapter}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-white/45 mt-1">
            {panelDomain
              ? `Quick access to every tool enabled for your ${panelDomain} panel role.`
              : `Every section and control available in one place (${totalOptionsCount} tools).`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter options (events, quiz, errors...)"
              className="h-10 rounded-xl border-white/[0.1] bg-[#0B0B0D] pl-10 pr-9 text-xs text-white placeholder:text-white/30"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear filter"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <span
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border shrink-0',
              isHiringOpen
                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/25 bg-rose-500/10 text-rose-300'
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                isHiringOpen ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
              )}
            />
            Hiring {isHiringOpen ? 'Open' : 'Closed'}
          </span>
        </div>
      </div>

      {/* ── Compact Live Status Bar ── */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-[#0B0B0D] px-4 py-3 text-xs">
        <span className="text-white/45 font-medium mr-1">Live:</span>
        <span className="rounded-full border border-white/[0.08] bg-[#050507] px-3 py-1 text-white/80 tabular-nums">
          <strong className="text-white">{totalApps}</strong> applications
        </span>
        <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-amber-300 tabular-nums">
          <strong>{pendingApps}</strong> pending review
        </span>
        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-emerald-300 tabular-nums">
          <strong>{hiredApps}</strong> hired
        </span>
        {isFullAdmin && (
          <>
            <span className="rounded-full border border-white/[0.08] bg-[#050507] px-3 py-1 text-white/80 tabular-nums">
              <strong className="text-white">{totalTeamSize}</strong> team members
            </span>
            <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-emerald-300 tabular-nums">
              <strong>₹{totalDonationsAmount.toLocaleString('en-IN')}</strong> raised
            </span>
          </>
        )}
      </div>

      {/* ── All Options Grid by Category ── */}
      {filteredGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/[0.08] bg-[#0B0B0D] py-16 text-center">
          <p className="text-sm font-medium text-white/75">No options match “{search}”</p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="mt-2 text-xs font-medium text-[#669DF6] hover:underline"
          >
            Clear search filter
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredGroups.map((group) => (
            <section
              key={group.id}
              className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-white/[0.06] px-5 py-3.5 sm:px-6">
                <div>
                  <h2 className="text-sm font-semibold text-white">{group.title}</h2>
                  <p className="text-xs text-white/45 mt-0.5">{group.description}</p>
                </div>
                <span className="text-[11px] text-white/35 font-medium tabular-nums shrink-0">
                  {group.options.length} {group.options.length === 1 ? 'option' : 'options'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-4 sm:p-5">
                {group.options.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <Link
                      key={opt.href + opt.title}
                      href={opt.href}
                      target={opt.external ? '_blank' : undefined}
                      rel={opt.external ? 'noopener noreferrer' : undefined}
                      className="group flex flex-col justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#050507] p-4 transition-all hover:border-white/[0.2] hover:bg-white/[0.03]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform group-hover:scale-105',
                            opt.tone
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          {opt.badge && (
                            <span className="rounded-full border border-white/[0.1] bg-white/[0.05] px-2 py-0.5 text-[10px] font-medium text-white/75 tabular-nums">
                              {opt.badge}
                            </span>
                          )}
                          <ArrowUpRight className="h-4 w-4 text-white/20 group-hover:text-white/75 transition-colors" />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-white group-hover:text-[#8AB4F8] transition-colors">
                          {opt.title}
                        </h3>
                        <p className="text-[11px] text-white/45 leading-relaxed line-clamp-2">
                          {opt.description}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
