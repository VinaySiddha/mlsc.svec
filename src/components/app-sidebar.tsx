'use client';

import * as React from "react";
import {
  LayoutDashboard,
  Users,
  Calendar,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  BarChart3,
  Shield,
  BookOpen,
  Briefcase,
  Globe,
  Settings,
  HelpCircle,
  Megaphone,
  Activity,
  Coins,
  FileText,
  UserCheck,
  SlidersHorizontal,
  Clock,
  Wallet,
  ReceiptText,
  ScrollText,
  AlertTriangle,
  Bug,
  Flag,
  UserPlus,
  GitPullRequest,
  CreditCard,
  Upload,
  FilePlus2,
  BrainCircuit,
  MessageSquare,
  LayoutTemplate,
} from "lucide-react";

import { NavMain, type NavMainItem } from "@/components/nav-main";
import { NavProjects } from "@/components/nav-projects";
import { NavUser } from "@/components/nav-user";
import { TeamSwitcher } from "@/components/team-switcher";
import { ChapterSwitcher } from "@/components/chapter-switcher";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/roles";

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  userRole: string;
  username: string;
  userEmail?: string;
  panelDomain?: string;
  adminChapter?: string;
  chapters?: string[];
}

const FULL_ACCESS_ROLES: string[] = [ROLES.SUPER_ADMIN, "admin"];
const EVENT_ACCESS_ROLES: string[] = [ROLES.SUPER_ADMIN, "admin", ROLES.EVENT_ADMIN];
const CONTENT_ACCESS_ROLES: string[] = [ROLES.SUPER_ADMIN, "admin", ROLES.COMMUNITY_MODERATOR];

export function AppSidebar({
  userRole,
  username,
  userEmail,
  panelDomain,
  adminChapter = "3.0",
  chapters = ["3.0", "4.0"],
  ...props
}: AppSidebarProps) {
  const isFullAdmin = FULL_ACCESS_ROLES.includes(userRole);
  const canSeeEvents = EVENT_ACCESS_ROLES.includes(userRole);
  const canSeeContent = CONTENT_ACCESS_ROLES.includes(userRole);
  const canSeeApplications =
    userRole === "super_admin" ||
    userRole === "admin" ||
    userRole === "panel" ||
    userRole === "common_panel" ||
    userRole === "view_only";

  const overviewItems: NavMainItem[] = [
    {
      title: "Dashboard",
      url: "/admin",
      icon: LayoutDashboard,
    },
    ...(isFullAdmin
      ? [
          {
            title: "Analytics",
            url: "/admin/analytics",
            icon: BarChart3,
          },
        ]
      : []),
  ];

  const eventsAndPeopleItems: NavMainItem[] = [
    ...(canSeeEvents
      ? [
          {
            title: "Events",
            url: "/admin/events",
            icon: Calendar,
            items: [
              { title: "All Events", url: "/admin/events", icon: CalendarDays },
              { title: "Registrations Hub", url: "/admin/events/registrations", icon: ClipboardList },
              { title: "Create Event", url: "/admin/events/new", icon: CalendarPlus },
            ],
          },
        ]
      : []),
    ...(canSeeApplications
      ? [
          {
            title: "Applications",
            url: "/admin/applications",
            icon: Briefcase,
            items: isFullAdmin
              ? [
                  { title: "All Applications", url: "/admin/applications", icon: FileText },
                  { title: "Attendance Tracker", url: "/admin/attendance", icon: UserCheck },
                  { title: "Hiring Settings", url: "/admin/hiring-settings", icon: SlidersHorizontal },
                  { title: "Set Deadline", url: "/admin/deadline", icon: Clock },
                ]
              : [
                  { title: "All Applications", url: "/admin/applications", icon: FileText },
                  { title: "Attendance Tracker", url: "/admin/attendance", icon: UserCheck },
                ],
          },
        ]
      : []),
    ...(isFullAdmin
      ? [
          {
            title: "Users",
            url: "/admin/users",
            icon: Shield,
          },
          {
            title: "Team",
            url: "/admin/team",
            icon: Users,
          },
        ]
      : []),
  ];

  const communityAndFinanceItems: NavMainItem[] = [
    ...(isFullAdmin
      ? [
          {
            title: "Payments",
            url: "/admin/payments",
            icon: Coins,
            items: [
              { title: "Overview & Reports", url: "/admin/payments", icon: Wallet },
              { title: "Donation Ledger", url: "/admin/payments/ledger", icon: ReceiptText },
            ],
          },
        ]
      : []),
    ...(canSeeContent
      ? [
          {
            title: "Announcements",
            url: "/admin/notifications",
            icon: Megaphone,
          },
        ]
      : []),
  ];

  const systemItems: NavMainItem[] = isFullAdmin
    ? [
        {
          title: "Operations Center",
          url: "/admin/operations",
          icon: Activity,
          items: [
            { title: "All Logs (Classified)", url: "/admin/operations/logs", icon: ScrollText },
            { title: "System Activity", url: "/admin/operations/activity", icon: Activity },
            { title: "Error Reports", url: "/admin/operations/errors", icon: AlertTriangle },
            { title: "Bug Feedback", url: "/admin/operations/bugs", icon: Bug },
            { title: "Community Flags", url: "/admin/operations/moderation", icon: Flag },
            { title: "Latest Users", url: "/admin/operations/users", icon: UserPlus },
            { title: "Contributor Requests", url: "/admin/operations/contributors", icon: Users },
            { title: "PR Merge Requests", url: "/admin/operations/pull-requests", icon: GitPullRequest },
            { title: "ATS Payments", url: "/admin/operations/ats-payments", icon: CreditCard },
          ],
        },
        {
          title: "Global Settings",
          url: "/admin/hiring-settings",
          icon: SlidersHorizontal,
        },
        {
          title: "Platform Tools",
          url: "#",
          icon: Settings,
          items: [
            { title: "Bulk Update", url: "/admin/bulk-update", icon: Upload },
            { title: "Internal Reg.", url: "/admin/internal-registration", icon: FilePlus2 },
            { title: "Quiz Manager", url: "/admin/quizzes", icon: BrainCircuit },
            { title: "Community", url: "/admin/community", icon: MessageSquare },
            { title: "Home Page Config", url: "/admin/home", icon: LayoutTemplate },
          ],
        },
      ]
    : [];

  const quickLinks = [
    { name: "Public Website", url: "/", icon: Globe },
    { name: "Hiring Form", url: "/apply", icon: BookOpen },
    { name: "Community Forum", url: "/community", icon: HelpCircle },
  ];

  const roleLabel = ROLE_LABELS[userRole as Role] || userRole;
  const userData = {
    name: username,
    email: userEmail || `${roleLabel} Access`,
    role: userRole,
  };

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-white/[0.07] bg-[#070709]"
      {...props}
    >
      <SidebarHeader className="gap-2 border-b border-white/[0.06] pb-3">
        <ChapterSwitcher
          userRole={userRole}
          currentChapter={adminChapter}
          chapters={chapters}
        />
        <TeamSwitcher userRole={userRole} panelDomain={panelDomain} />
      </SidebarHeader>

      <SidebarContent className="gap-1 py-2">
        <NavMain label="Overview" items={overviewItems} />
        {eventsAndPeopleItems.length > 0 && (
          <NavMain label="Events & People" items={eventsAndPeopleItems} />
        )}
        {communityAndFinanceItems.length > 0 && (
          <NavMain label="Community & Finance" items={communityAndFinanceItems} />
        )}
        {systemItems.length > 0 && (
          <NavMain label="System" items={systemItems} />
        )}
        <div className="mt-2 border-t border-white/[0.05] pt-2">
          <NavProjects projects={quickLinks} />
        </div>
      </SidebarContent>

      <SidebarFooter className="border-t border-white/[0.06] pt-2">
        <NavUser user={userData} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
