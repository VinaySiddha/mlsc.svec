"use client";

import React, { useEffect, useState } from "react";
import { AlignLeft } from "lucide-react";

interface TocItem {
  id: string;
  text: string;
  level: number;
}

interface DocsTocProps {
  toc: TocItem[];
}

export function DocsToc({ toc }: DocsTocProps) {
  const [activeId, setActiveId] = useState<string>("");

  useEffect(() => {
    if (toc.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        });
      },
      { rootMargin: "-80px 0% -65% 0%", threshold: 0.1 }
    );

    toc.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [toc]);

  if (!toc || toc.length === 0) return null;

  return (
    <aside className="hidden xl:block w-64 shrink-0 sticky top-20 h-[calc(100vh-6rem)] overflow-y-auto pl-4 pr-2 py-4 text-xs custom-scrollbar">
      <div className="flex items-center gap-2 font-semibold text-neutral-400 uppercase tracking-wider mb-4 font-mono text-[10px]">
        <AlignLeft className="w-3.5 h-3.5 text-[#4285F4]" />
        <span>On this page</span>
      </div>

      <nav className="relative border-l border-white/[0.08] space-y-1">
        {toc.map((item) => {
          const isActive = activeId === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                const el = document.getElementById(item.id);
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "start" });
                  setActiveId(item.id);
                  history.pushState(null, "", `#${item.id}`);
                }
              }}
              className={`block py-1 transition-all leading-snug truncate -ml-px border-l-2 ${
                item.level === 3 ? "pl-5 text-[11px]" : "pl-3 text-xs"
              } ${
                isActive
                  ? "border-[#4285F4] text-[#7AB0FF] font-medium"
                  : "border-transparent text-neutral-400 hover:text-neutral-200 hover:border-white/25"
              }`}
              title={item.text}
            >
              {item.text}
            </a>
          );
        })}
      </nav>
    </aside>
  );
}
