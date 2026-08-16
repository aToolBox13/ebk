export function HeatCheckBadge({ compact = false }: { compact?: boolean; reason?: string }) {
  if (compact) {
    return (
      <span className="heat-bg-compact inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-white shadow-[0_0_10px_-2px_rgba(255,90,20,0.9)]">
        Hot
      </span>
    );
  }
  return (
    <div className="heat-bg relative inline-flex items-center rounded-full px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.2em] text-white overflow-hidden">
      <span className="relative z-10 drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">Heat Check</span>
    </div>
  );
}
