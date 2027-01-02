'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[Admin Error Boundary]', error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-lg w-full rounded-2xl border border-rose-500/25 bg-[#0B0B0D] p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-bold tracking-tight text-white">
            Admin Page Error
          </h2>
          <p className="text-xs text-white/50 leading-relaxed">
            This admin view hit a server or rendering error. Retry below or share the trace digest from your deployment logs.
          </p>
        </div>

        {(error.digest || error.message) && (
          <div className="rounded-xl border border-white/[0.08] bg-[#050507] p-3 text-left font-mono text-[11px] space-y-1.5 break-all">
            {error.digest && (
              <p className="text-amber-300">Digest: {error.digest}</p>
            )}
            <p className="text-white/60 line-clamp-4">{error.message || 'Unknown error'}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <Button
            onClick={() => reset()}
            className="h-9 rounded-xl bg-[#4285F4] text-white hover:bg-[#3367D6] text-xs font-semibold"
          >
            <RotateCw className="mr-1.5 h-3.5 w-3.5" />
            Try Again
          </Button>
          <Button
            asChild
            variant="outline"
            className="h-9 rounded-xl border-white/[0.1] bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.08]"
          >
            <Link href="/">
              <Home className="mr-1.5 h-3.5 w-3.5" />
              Back to Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
