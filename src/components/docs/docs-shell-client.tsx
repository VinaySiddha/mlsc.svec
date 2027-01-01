"use client";

import React, { useEffect, useState } from "react";
import { DocCategory, DocMeta } from "@/lib/docs";
import { DocsSidebar } from "./docs-sidebar";
import { DocsSearchModal } from "./docs-search-modal";

interface DocsShellClientProps {
  categories: DocCategory[];
  docs: DocMeta[];
  children: React.ReactNode;
}

export function DocsShellClient({ categories, docs, children }: DocsShellClientProps) {
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex-1 flex max-w-[1600px] w-full mx-auto">
      <DocsSidebar categories={categories} onOpenSearch={() => setSearchOpen(true)} />

      <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-12 py-8 lg:py-10 overflow-x-hidden">
        {children}
      </main>

      <DocsSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        docs={docs}
      />
    </div>
  );
}
