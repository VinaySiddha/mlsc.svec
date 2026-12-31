'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Slim, non-blocking top progress bar (Linear / Vercel style).
 * Starts instantly on internal link clicks and smoothly finishes when the route arrives.
 */
export function NavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const timersRef = useRef<number[]>([]);
  const isNavigatingRef = useRef(false);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const finish = () => {
    if (!isNavigatingRef.current) return;
    isNavigatingRef.current = false;
    clearTimers();
    setProgress(100);
    const hideId = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 240);
    timersRef.current.push(hideId);
  };

  const start = () => {
    clearTimers();
    isNavigatingRef.current = true;
    setVisible(true);
    setProgress(18);

    timersRef.current.push(
      window.setTimeout(() => setProgress(46), 120),
      window.setTimeout(() => setProgress(72), 380),
      window.setTimeout(() => setProgress(86), 900),
      // Safety reset in case navigation is aborted or stays on the same route
      window.setTimeout(() => finish(), 8000)
    );
  };

  useEffect(() => {
    finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, searchParams]);

  useEffect(() => {
    const handleAnchorClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor || !anchor.href) return;
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      try {
        const url = new URL(anchor.href);
        const currentUrl = new URL(window.location.href);
        if (
          url.origin === currentUrl.origin &&
          (url.pathname !== currentUrl.pathname || url.search !== currentUrl.search)
        ) {
          start();
        }
      } catch {
        // Ignore invalid URLs
      }
    };

    window.addEventListener('click', handleAnchorClick, true);
    return () => {
      window.removeEventListener('click', handleAnchorClick, true);
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[99999] pointer-events-none h-[2.5px] bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-r from-[#4285F4] via-[#60A5FA] to-[#34A853] shadow-[0_0_10px_rgba(66,133,244,0.75)] transition-[width,opacity] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          width: `${progress}%`,
          transitionDuration: progress === 100 ? '180ms' : '360ms',
          opacity: progress === 100 ? 0.65 : 1,
        }}
      />
    </div>
  );
}
