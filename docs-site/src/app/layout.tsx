import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { getAllDocCategories, getAllDocsList } from "@/lib/docs";
import { DocsShellClient } from "@/components/docs-shell-client";
import { ArrowLeft, BookOpen, ExternalLink, Github, Activity } from "lucide-react";

export const metadata: Metadata = {
  title: {
    default: "MLSC SVEC Docs — Single Source of Truth",
    template: "%s | MLSC SVEC Docs",
  },
  description:
    "Official engineering docs, Next.js 16 + Go microservice architecture, Firestore schemas, runbooks, and club governance for MLSC SVEC.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const categories = getAllDocCategories();
  const allDocs = getAllDocsList();

  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#050507] text-white flex flex-col font-sans selection:bg-[#4285F4]/30 selection:text-white antialiased relative">
        {/* Subtle ambient aurora + grid backdrop */}
        <div
          aria-hidden="true"
          className="fixed inset-0 docs-grid-bg pointer-events-none opacity-60"
        />
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[420px] docs-aurora pointer-events-none"
        />

        {/* Slim 4-color MLSC top brand ribbon */}
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-[2px] z-50 bg-gradient-to-r from-[#4285F4] via-[#34A853] via-60% via-[#FBBC04] to-[#EA4335]"
        />

        {/* Top Global Header */}
        <header className="sticky top-0 z-40 w-full border-b border-white/[0.07] bg-[#070709]/80 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8 max-w-[1600px] mx-auto">
            <div className="flex items-center gap-3 min-w-0">
              <a
                href="https://mlscsvec.com"
                className="flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-white transition-colors py-1.5 px-2.5 rounded-lg hover:bg-white/[0.06] shrink-0"
                title="Return to Main Portal"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Main Site</span>
              </a>
              <div className="h-4 w-px bg-white/10 shrink-0" />
              <Link href="/" className="flex items-center gap-2.5 group min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#4285F4]/25 to-[#34A853]/15 border border-[#4285F4]/35 flex items-center justify-center text-[#7AB0FF] shadow-[0_0_20px_rgba(66,133,244,0.18)] group-hover:scale-105 transition-transform shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-sm tracking-tight text-white group-hover:text-[#7AB0FF] transition-colors truncate">
                    MLSC SVEC Docs
                  </span>
                  <span className="hidden xs:inline-flex text-[10px] font-mono bg-[#4285F4]/10 text-[#7AB0FF] border border-[#4285F4]/25 px-1.5 py-0.5 rounded-md font-semibold shrink-0">
                    v2.0
                  </span>
                </div>
              </Link>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <a
                href="https://backend-go-376409105264.us-central1.run.app/v1/operations/health"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden md:flex items-center gap-1.5 text-[11px] font-medium text-emerald-300/90 hover:text-emerald-200 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-lg transition-all"
                title="Live Go Backend Health"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <Activity className="w-3 h-3" />
                <span>API Live</span>
              </a>
              <a
                href="https://github.com/MLSC-SVEC/mlsc.svec"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs text-neutral-300 hover:text-white bg-white/[0.04] border border-white/10 hover:border-white/20 px-3 py-1.5 rounded-lg transition-all"
              >
                <Github className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">GitHub</span>
              </a>
              <a
                href="https://mlscsvec.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex items-center gap-1 text-xs text-[#7AB0FF] hover:text-blue-200 font-medium px-2 py-1.5 rounded-lg hover:bg-[#4285F4]/10 transition-colors"
              >
                <span>mlscsvec.com</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </header>

        <div className="relative z-10 flex-1 flex flex-col">
          <DocsShellClient categories={categories} docs={allDocs}>
            {children}
          </DocsShellClient>
        </div>
      </body>
    </html>
  );
}
