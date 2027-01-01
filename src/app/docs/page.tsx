import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getAllDocCategories } from "@/lib/docs";
import {
  BookOpen,
  Compass,
  Users,
  Shield,
  Calendar,
  Settings,
  Code2,
  Cpu,
  FileText,
  HelpCircle,
  RefreshCw,
  ArrowRight,
  Sparkles,
  Layers,
  Terminal,
  Database,
  Rocket,
  ShieldCheck,
  Server,
  Zap,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Documentation Hub",
  description:
    "Single Source of Truth documentation for MLSC SVEC — onboarding, teams, RBAC, events, Next.js 16 + Go 1.23 architecture, Firestore schemas, and deployment runbooks.",
  alternates: {
    canonical: "https://mlscsvec.com/docs/",
  },
  openGraph: {
    title: "Documentation Hub | MLSC X SVEC",
    description:
      "Official Single Source of Truth documentation for MLSC SVEC.",
    url: "https://mlscsvec.com/docs/",
  },
};

const ICON_MAP: Record<string, React.ElementType> = {
  BookOpen,
  Compass,
  Users,
  Shield,
  Calendar,
  Settings,
  Code2,
  Cpu,
  FileText,
  HelpCircle,
  RefreshCw,
};

const SECTION_ACCENTS: Record<
  string,
  { badge: string; border: string; icon: string; hoverIcon: string }
> = {
  "01": { badge: "bg-blue-500/10 text-blue-300 border-blue-500/25", border: "hover:border-blue-500/40", icon: "text-blue-400", hoverIcon: "group-hover/item:text-blue-400" },
  "02": { badge: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25", border: "hover:border-emerald-500/40", icon: "text-emerald-400", hoverIcon: "group-hover/item:text-emerald-400" },
  "03": { badge: "bg-cyan-500/10 text-cyan-300 border-cyan-500/25", border: "hover:border-cyan-500/40", icon: "text-cyan-400", hoverIcon: "group-hover/item:text-cyan-400" },
  "04": { badge: "bg-violet-500/10 text-violet-300 border-violet-500/25", border: "hover:border-violet-500/40", icon: "text-violet-400", hoverIcon: "group-hover/item:text-violet-400" },
  "05": { badge: "bg-amber-500/10 text-amber-300 border-amber-500/25", border: "hover:border-amber-500/40", icon: "text-amber-400", hoverIcon: "group-hover/item:text-amber-400" },
  "06": { badge: "bg-orange-500/10 text-orange-300 border-orange-500/25", border: "hover:border-orange-500/40", icon: "text-orange-400", hoverIcon: "group-hover/item:text-orange-400" },
  "07": { badge: "bg-sky-500/10 text-sky-300 border-sky-500/25", border: "hover:border-sky-500/40", icon: "text-sky-400", hoverIcon: "group-hover/item:text-sky-400" },
  "08": { badge: "bg-indigo-500/10 text-indigo-300 border-indigo-500/25", border: "hover:border-indigo-500/40", icon: "text-indigo-400", hoverIcon: "group-hover/item:text-indigo-400" },
  "09": { badge: "bg-rose-500/10 text-rose-300 border-rose-500/25", border: "hover:border-rose-500/40", icon: "text-rose-400", hoverIcon: "group-hover/item:text-rose-400" },
  "10": { badge: "bg-teal-500/10 text-teal-300 border-teal-500/25", border: "hover:border-teal-500/40", icon: "text-teal-400", hoverIcon: "group-hover/item:text-teal-400" },
  "11": { badge: "bg-lime-500/10 text-lime-300 border-lime-500/25", border: "hover:border-lime-500/40", icon: "text-lime-400", hoverIcon: "group-hover/item:text-lime-400" },
};

const FEATURED_TECH = [
  {
    href: "/docs/07-technical-documentation/02-architecture-and-tech-stack",
    title: "System Architecture",
    desc: "Next.js 16 + Go 1.23 dual-auth sequence & CDN map.",
    icon: Server,
    color: "text-[#7AB0FF]",
    ring: "from-blue-500/20 to-cyan-500/5 border-blue-500/25 hover:border-blue-400/50",
  },
  {
    href: "/docs/07-technical-documentation/05-apis-and-backend-services",
    title: "126+ Go API Routes",
    desc: "18 modules, Cashfree webhooks, SMTP & Go client SDK.",
    icon: Zap,
    color: "text-emerald-300",
    ring: "from-emerald-500/20 to-teal-500/5 border-emerald-500/25 hover:border-emerald-400/50",
  },
  {
    href: "/docs/07-technical-documentation/06-database-and-firestore-schema",
    title: "25 Firestore Collections",
    desc: "Verified ER diagram, field maps & legacy query rules.",
    icon: Database,
    color: "text-amber-300",
    ring: "from-amber-500/20 to-orange-500/5 border-amber-500/25 hover:border-amber-400/50",
  },
  {
    href: "/docs/07-technical-documentation/07-deployment-and-ci-cd",
    title: "Deploy & CI/CD",
    desc: "Firebase App Hosting, Cloud Run & Secret Manager.",
    icon: Rocket,
    color: "text-violet-300",
    ring: "from-violet-500/20 to-fuchsia-500/5 border-violet-500/25 hover:border-violet-400/50",
  },
];

export default function DocsHomePage() {
  const categories = getAllDocCategories();
  const totalDocs = categories.reduce((acc, cat) => acc + cat.docs.length, 0);

  return (
    <div className="max-w-5xl mx-auto space-y-14 pb-20 animate-doc-enter">
      {/* Hero Showcase */}
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#0B0D14] via-[#090A0D] to-[#080C0A] p-7 sm:p-10 lg:p-12 shadow-2xl">
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#4285F4]/15 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-[#34A853]/10 blur-3xl pointer-events-none"
        />

        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#4285F4]/10 border border-[#4285F4]/30 text-[#7AB0FF] text-[11px] font-mono font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Single Source of Truth · Chapter 4.0 · Jan 2027</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.08]">
            <span className="text-white">MLSC SVEC </span>
            <span className="bg-gradient-to-r from-[#7AB0FF] via-[#60A5FA] to-[#34A853] bg-clip-text text-transparent">
              Engineering & Club Docs
            </span>
          </h1>

          <p className="text-sm sm:text-base text-neutral-300/85 leading-relaxed max-w-2xl">
            Crystal-clear playbooks for everything powering Sri Vasavi Engineering College&apos;s Microsoft Learn Student Club — from onboarding and events to our Next.js 16 + Go 1.23 cloud platform.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/docs/07-technical-documentation/02-architecture-and-tech-stack"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4285F4] hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-blue-500/25 transition-all hover:-translate-y-0.5"
            >
              <span>Explore Architecture</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/docs/07-technical-documentation/11-technical-review-2027"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/15 text-white text-xs sm:text-sm font-semibold transition-all hover:-translate-y-0.5"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>2027 Technical Review</span>
            </Link>
          </div>
        </div>

        {/* Snapshot Metrics Strip */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 mt-8 pt-7 border-t border-white/[0.07]">
          {[
            { label: "Divisions", value: `${categories.length}`, icon: Layers, accent: "text-[#7AB0FF]" },
            { label: "Total Articles", value: `${totalDocs}`, icon: FileText, accent: "text-emerald-300" },
            { label: "Go Modules", value: "18", icon: Server, accent: "text-amber-300" },
            { label: "Collections", value: "25", icon: Database, accent: "text-violet-300" },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl border border-white/[0.07] bg-black/35 backdrop-blur-sm px-4 py-3 flex items-center justify-between"
              >
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-neutral-500">
                    {stat.label}
                  </p>
                  <p className={`text-xl font-black mt-0.5 tabular-nums ${stat.accent}`}>
                    {stat.value}
                  </p>
                </div>
                <Icon className="w-4 h-4 text-neutral-600" />
              </div>
            );
          })}
        </div>
      </section>

      {/* Featured Technical Deep Dives */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Code2 className="w-5 h-5 text-[#4285F4]" />
            <span>Featured Technical Deep-Dives</span>
          </h2>
          <Link
            href="/docs/07-technical-documentation/01-technical-guidelines-and-policy"
            className="text-xs font-medium text-[#7AB0FF] hover:text-blue-200 inline-flex items-center gap-1"
          >
            <span>All tech docs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURED_TECH.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group p-5 rounded-2xl bg-gradient-to-br ${item.ring} border backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between`}
              >
                <div className="space-y-3">
                  <div className="w-9 h-9 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center">
                    <Icon className={`w-4 h-4 ${item.color}`} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{item.title}</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed mt-1">{item.desc}</p>
                  </div>
                </div>
                <div className={`mt-4 inline-flex items-center gap-1 text-[11px] font-semibold ${item.color}`}>
                  <span>Open spec</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Role-Based Quick Start Paths */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Compass className="w-5 h-5 text-emerald-400" />
          <span>Start by Role</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              href: "/docs/02-getting-started/01-new-member-guide",
              tag: "01 · Member",
              title: "New Member Guide",
              desc: "Onboarding, community channels, and profile setup.",
              accent: "text-blue-300",
              border: "hover:border-blue-500/40",
            },
            {
              href: "/docs/02-getting-started/02-new-volunteer-guide",
              tag: "02 · Volunteer",
              title: "Volunteer Guide",
              desc: "Expectations, task workflows, and domain channels.",
              accent: "text-emerald-300",
              border: "hover:border-emerald-500/40",
            },
            {
              href: "/docs/07-technical-documentation/03-development-setup",
              tag: "03 · Developer",
              title: "Developer Setup",
              desc: "Next.js 16, Go 1.23, local .env & Swagger UI.",
              accent: "text-violet-300",
              border: "hover:border-violet-500/40",
            },
            {
              href: "/docs/06-administration/01-admin-responsibilities",
              tag: "04 · Admin",
              title: "Admin Console",
              desc: "Events, bulk team import, RBAC & unified logs.",
              accent: "text-amber-300",
              border: "hover:border-amber-500/40",
            },
          ].map((role) => (
            <Link
              key={role.href}
              href={role.href}
              className={`group p-5 rounded-2xl bg-[#0A0A0D]/90 border border-white/[0.08] ${role.border} hover:bg-white/[0.03] transition-all flex flex-col justify-between`}
            >
              <div>
                <span className={`text-[10px] font-mono font-semibold uppercase tracking-wider ${role.accent}`}>
                  {role.tag}
                </span>
                <h3 className="text-sm font-bold text-white mt-1.5">{role.title}</h3>
                <p className="text-xs text-neutral-400 mt-1 leading-relaxed">{role.desc}</p>
              </div>
              <div className={`mt-4 inline-flex items-center gap-1 text-xs font-medium ${role.accent}`}>
                <span>Read guide</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* All 11 Documentation Divisions Grid */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#4285F4]" />
            <span>All Documentation Sections</span>
          </h2>
          <span className="text-xs font-mono text-neutral-500">
            {categories.length} sections · {totalDocs} articles
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {categories.map((cat) => {
            const IconComponent = ICON_MAP[cat.iconName] || FileText;
            const firstDocPath = cat.docs[0]?.path || "/docs";
            const accent = SECTION_ACCENTS[cat.number] || SECTION_ACCENTS["01"];

            return (
              <div
                key={cat.id}
                className={`p-6 rounded-2xl bg-[#0A0A0D]/85 border border-white/[0.08] ${accent.border} transition-all duration-200 flex flex-col justify-between group`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center ${accent.icon}`}>
                        <IconComponent className="w-4 h-4" />
                      </div>
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${accent.badge}`}>
                        SECTION {cat.number}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-neutral-500 bg-white/[0.03] px-2 py-0.5 rounded-md border border-white/[0.06]">
                      {cat.docs.length} articles
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white mb-1.5">{cat.title}</h3>
                  <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed mb-4">
                    {cat.description}
                  </p>

                  <div className="space-y-1 border-t border-white/[0.06] pt-3">
                    {cat.docs.slice(0, 4).map((doc) => (
                      <Link
                        key={doc.slug}
                        href={doc.path}
                        className="flex items-center justify-between text-xs text-neutral-300 hover:text-white py-1.5 px-2 -mx-2 rounded-lg hover:bg-white/[0.04] transition-colors group/item"
                      >
                        <span className="truncate pr-2">{doc.title}</span>
                        <ArrowRight className={`w-3 h-3 text-neutral-600 ${accent.hoverIcon} shrink-0 transition-transform group-hover/item:translate-x-0.5`} />
                      </Link>
                    ))}
                    {cat.docs.length > 4 && (
                      <div className="text-[11px] text-neutral-500 italic pt-1 px-2">
                        + {cat.docs.length - 4} more articles
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-white/[0.06]">
                  <Link
                    href={firstDocPath}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${accent.icon} hover:opacity-80 transition-opacity`}
                  >
                    <span>Browse {cat.title}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Single Source of Truth Banner */}
      <section className="relative overflow-hidden p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-[#4285F4]/15 via-[#0A0D14] to-[#34A853]/10 border border-[#4285F4]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[#7AB0FF] font-semibold text-sm">
            <Terminal className="w-4 h-4" />
            <span>Single Source of Truth Mandate</span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-300/80 max-w-2xl leading-relaxed">
            If an architecture flow, API endpoint, database collection, or operational SOP isn&apos;t documented here, it isn&apos;t institutional knowledge.
          </p>
        </div>
        <a
          href="https://github.com/MLSC-SVEC/mlsc.svec/tree/main/docs"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 px-5 py-2.5 rounded-xl bg-[#4285F4] hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-lg shadow-blue-500/25 hover:-translate-y-0.5"
        >
          Contribute on GitHub
        </a>
      </section>
    </div>
  );
}
