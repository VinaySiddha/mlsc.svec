export default function RootLoading() {
  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] pointer-events-none h-[2.5px] overflow-hidden bg-transparent">
      <div className="h-full w-2/3 animate-pulse bg-gradient-to-r from-[#4285F4] via-[#60A5FA] to-[#34A853] shadow-[0_0_10px_rgba(66,133,244,0.7)]" />
    </div>
  );
}
