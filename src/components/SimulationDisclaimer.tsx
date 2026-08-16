/**
 * Fine-print simulation disclaimer. Renders as tiny, low-contrast text so it
 * doesn't interrupt the UI but is always visible. Place near trading /
 * portfolio surfaces (dashboard, marketplace, player detail).
 */
export function SimulationDisclaimer({ className }: { className?: string }) {
  return (
    <p className={`mt-8 text-[10px] leading-relaxed text-muted-foreground/60 text-center px-4 ${className ?? ""}`}>
      EBK is a fantasy simulation. No real money, securities, or wagers are
      involved. Not affiliated with, endorsed by, or sponsored by the NBA, NBPA,
      any team, or any player.
    </p>
  );
}
