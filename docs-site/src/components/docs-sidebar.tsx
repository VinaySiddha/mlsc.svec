"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DocCategory } from "@/lib/docs";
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
  Search,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  ExternalLink,
  ChevronsDownUp,
  ChevronsUpDown,
} from "lucide-react";

interface DocsSidebarProps {
  categories: DocCategory[];
  onOpenSearch: () => void;
}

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

const NUM_COLORS: Record<string, string> = {
  "01": "text-blue-400",
  "02": "text-emerald-400",
  "03": "text-cyan-400",
  "04": "text-violet-400",
  "05": "text-amber-400",
  "06": "text-orange-400",
  "07": "text-sky-400",
  "08": "text-indigo-400",
  "09": "text-rose-400",
  "10": "text-teal-400",
  "11": "text-lime-400",
};

export function DocsSidebar({ categories, onOpenSearch }: DocsSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    categories.forEach((cat) => {
      const isActive = cat.docs.some((doc) => doc.path === pathname);
      initial[cat.id] = isActive || ["01-introduction", "02-getting-started", "07-technical-documentation"].includes(cat.id);
    });
    return initial;
  });

  const allExpanded = categories.every((c) => expandedCategories[c.id]);

  const toggleAll = () => {
    const next: Record<string, boolean> = {};
    categories.forEach((c) => {
      next[c.id] = !allExpanded;
    });
    setExpandedCategories(next);
  };

  const toggleCategory = (catId: string) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full py-4 text-sm">
      {/* Search Bar Trigger */}
      <div className="px-4 mb-3">
        <button
          onClick={() => {
            onOpenSearch();
            setMobileOpen(false);
          }}
          className="w-full flex items-center justify-between px-3 py-2 text-xs text-neutral-400 bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 hover:border-[#4285F4]/40 rounded-xl transition-all group"
        >
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-neutral-500 group-hover:text-[#7AB0FF] transition-colors" />
            <span>Quick search...</span>
          </div>
          <kbd className="text-[10px] bg-black/40 text-neutral-400 px-1.5 py-0.5 rounded border border-white/10 font-mono">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Overview + Expand/Collapse */}
      <div className="px-4 mb-3 flex items-center gap-1.5">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className={`flex-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
            pathname === "/"
              ? "bg-[#4285F4]/15 text-[#7AB0FF] border border-[#4285F4]/30 shadow-[0_0_20px_rgba(66,133,244,0.12)]"
              : "text-neutral-300 hover:text-white hover:bg-white/[0.05] border border-transparent"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 text-[#4285F4]" />
          <span>Overview Hub</span>
        </Link>
        <button
          type="button"
          onClick={toggleAll}
          title={allExpanded ? "Collapse all sections" : "Expand all sections"}
          aria-label={allExpanded ? "Collapse all sections" : "Expand all sections"}
          className="h-8 w-8 shrink-0 flex items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:text-white hover:bg-white/[0.07] transition-colors"
        >
          {allExpanded ? (
            <ChevronsDownUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronsUpDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Categories Navigation */}
      <div className="flex-1 overflow-y-auto px-3 space-y-2 custom-scrollbar">
        {categories.map((cat) => {
          const IconComponent = ICON_MAP[cat.iconName] || FileText;
          const isExpanded = !!expandedCategories[cat.id];
          const hasActiveDoc = cat.docs.some((doc) => doc.path === pathname);
          const numColor = NUM_COLORS[cat.number] || "text-[#4285F4]";

          return (
            <div key={cat.id} className="space-y-0.5">
              <button
                onClick={() => toggleCategory(cat.id)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold tracking-wide transition-colors ${
                  hasActiveDoc
                    ? "text-white bg-white/[0.05]"
                    : "text-neutral-400 hover:text-neutral-100 hover:bg-white/[0.03]"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`text-[10px] font-mono font-bold ${numColor} shrink-0`}>
                    {cat.number}
                  </span>
                  <IconComponent className={`w-3.5 h-3.5 shrink-0 ${hasActiveDoc ? numColor : "text-neutral-500"}`} />
                  <span className="truncate">{cat.title}</span>
                </div>
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                )}
              </button>

              {isExpanded && (
                <div className="ml-4 pl-2.5 border-l border-white/[0.07] space-y-0.5 py-0.5">
                  {cat.docs.map((doc) => {
                    const isActive = pathname === doc.path;
                    return (
                      <Link
                        key={doc.slug}
                        href={doc.path}
                        onClick={() => setMobileOpen(false)}
                        className={`block px-2.5 py-1.5 text-xs rounded-md transition-all truncate ${
                          isActive
                            ? "font-semibold text-[#7AB0FF] bg-[#4285F4]/10 border-l-2 border-[#4285F4] -ml-[11px] pl-[11px]"
                            : "text-neutral-400 hover:text-white hover:bg-white/[0.04]"
                        }`}
                        title={doc.title}
                      >
                        {doc.title}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Quick Links */}
      <div className="px-4 pt-3 mt-auto border-t border-white/[0.07]">
        <a
          href="https://mlscsvec.com"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-2.5 py-2 rounded-lg text-xs text-neutral-400 hover:text-white hover:bg-white/[0.04] transition-colors"
        >
          <span>Main Portal</span>
          <ExternalLink className="w-3.5 h-3.5 text-neutral-500" />
        </a>
      </div>
    </div>
  );

  return (
    <>
      <div className="lg:hidden sticky top-16 z-30 flex items-center justify-between px-4 py-2.5 bg-[#070709]/95 backdrop-blur-xl border-b border-white/[0.07]">
        <button
          onClick={() => setMobileOpen(true)}
          className="flex items-center gap-2 text-xs font-semibold text-neutral-200 hover:text-white"
        >
          <Menu className="w-4 h-4 text-[#4285F4]" />
          <span>Docs Menu</span>
        </button>

        <button
          onClick={onOpenSearch}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-neutral-300 bg-white/[0.05] border border-white/10 rounded-lg"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Search</span>
        </button>
      </div>

      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="fixed inset-y-0 left-0 w-4/5 max-w-xs bg-[#070709] border-r border-white/10 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
              <span className="font-bold text-sm text-white">Documentation</span>
              <button
                onClick={() => setMobileOpen(false)}
                className="text-neutral-400 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <SidebarContent />
            </div>
          </div>
        </div>
      )}

      <aside className="hidden lg:block w-72 shrink-0 sticky top-16 h-[calc(100vh-4rem)] border-r border-white/[0.07] bg-[#070709]/65 backdrop-blur-xl">
        <SidebarContent />
      </aside>
    </>
  );
}
