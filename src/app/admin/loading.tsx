export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Page header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-xl bg-white/[0.06]" />
          <div className="h-3.5 w-80 max-w-full rounded-lg bg-white/[0.04]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-28 rounded-xl bg-white/[0.05]" />
          <div className="h-9 w-32 rounded-xl bg-[#4285F4]/15" />
        </div>
      </div>

      {/* KPI Bento skeleton row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-white/[0.07] bg-[#0B0B0D] p-5 flex items-center justify-between"
          >
            <div className="space-y-2.5 flex-1">
              <div className="h-3 w-20 rounded bg-white/[0.05]" />
              <div className="h-7 w-16 rounded-lg bg-white/[0.08]" />
            </div>
            <div className="h-9 w-9 rounded-xl bg-white/[0.04]" />
          </div>
        ))}
      </div>

      {/* Main content bento skeleton */}
      <div className="rounded-2xl border border-white/[0.07] bg-[#0B0B0D] overflow-hidden">
        <div className="border-b border-white/[0.06] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="h-9 w-64 max-w-full rounded-xl bg-white/[0.05]" />
          <div className="flex gap-2">
            <div className="h-9 w-24 rounded-xl bg-white/[0.04]" />
            <div className="h-9 w-24 rounded-xl bg-white/[0.04]" />
          </div>
        </div>
        <div className="divide-y divide-white/[0.05]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="h-9 w-9 shrink-0 rounded-full bg-white/[0.05]" />
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="h-3.5 w-44 max-w-[70%] rounded bg-white/[0.07]" />
                  <div className="h-2.5 w-28 max-w-[50%] rounded bg-white/[0.04]" />
                </div>
              </div>
              <div className="hidden sm:block h-5 w-16 rounded-full bg-white/[0.05]" />
              <div className="h-8 w-24 rounded-lg bg-white/[0.05]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
