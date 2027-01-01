export default function RootLoading() {
  return (
    <div className="min-h-screen bg-black text-white">
      {/* Slim top progress bar */}
      <div className="fixed top-0 left-0 right-0 z-[9999] pointer-events-none h-[2.5px] overflow-hidden bg-transparent">
        <div className="h-full w-2/3 animate-pulse bg-gradient-to-r from-[#4285F4] via-[#60A5FA] to-[#34A853] shadow-[0_0_10px_rgba(66,133,244,0.7)]" />
      </div>

      {/* Full-page skeleton placeholder while route streams */}
      <div className="mx-auto max-w-6xl px-6 md:px-10 pt-32 pb-20 space-y-10 animate-pulse">
        <div className="space-y-4 max-w-2xl">
          <div className="h-5 w-32 rounded-full bg-white/[0.06]" />
          <div className="h-12 w-3/4 rounded-2xl bg-white/[0.07]" />
          <div className="h-4 w-full rounded-lg bg-white/[0.04]" />
          <div className="h-4 w-5/6 rounded-lg bg-white/[0.04]" />
          <div className="flex gap-3 pt-2">
            <div className="h-10 w-36 rounded-xl bg-[#4285F4]/20" />
            <div className="h-10 w-28 rounded-xl bg-white/[0.05]" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="rounded-2xl border border-white/[0.07] bg-[#0B0B0D] p-5 space-y-4"
            >
              <div className="h-36 w-full rounded-xl bg-white/[0.05]" />
              <div className="space-y-2">
                <div className="h-4 w-2/3 rounded bg-white/[0.07]" />
                <div className="h-3 w-full rounded bg-white/[0.04]" />
                <div className="h-3 w-4/5 rounded bg-white/[0.04]" />
              </div>
              <div className="flex items-center justify-between pt-1">
                <div className="h-6 w-20 rounded-full bg-white/[0.05]" />
                <div className="h-8 w-24 rounded-lg bg-white/[0.06]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
