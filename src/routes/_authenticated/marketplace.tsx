import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, TrendingUp, TrendingDown } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { HeatCheckBadge } from "@/components/HeatCheckBadge";
import { supabase } from "@/integrations/supabase/client";
import { formatCurrency, formatPct } from "@/lib/format";
import { PlayerJersey } from "@/components/PlayerJersey";
import { SimulationDisclaimer } from "@/components/SimulationDisclaimer";
import { useDailyOpens } from "@/hooks/use-daily-opens";
import { computeTickers } from "@/lib/playerJerseys";

export const Route = createFileRoute("/_authenticated/marketplace")({
  head: () => ({ meta: [{ title: "Marketplace · EBK" }] }),
  component: Marketplace,
});

const FILTERS = ["All Players", "Hottest Risers", "Top Fallers", "Guards", "Forwards", "Centers"] as const;

function Marketplace() {
  const opens = useDailyOpens();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All Players");
  const [q, setQ] = useState("");

  // Note: seed-players is an admin-only operation — it now requires a service-role
  // bearer and is invoked out-of-band (never from the client).


  const playersQ = useQuery({
    queryKey: ["players", "active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("players")
        .select("*")
        .eq("is_active", true)
        .order("price", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });


  const heatQ = useQuery({
    queryKey: ["heat-check-active"],
    queryFn: async () => {
      const { data } = await supabase
        .from("heat_check_events")
        .select("player_id")
        .gt("active_until", new Date().toISOString());
      return new Set((data ?? []).map((d) => d.player_id));
    },
    refetchInterval: 60_000,
  });
  const heatSet = heatQ.data ?? new Set<string>();

  const openMap = opens.data;
  // Only trust real intraday deltas from price_history. Never fall back to
  // players.change_percentage — it can be stale/inverted vs the live price.
  const intraPct = (id: string, price: number) => {
    const o = openMap?.get(id);
    return o && o > 0 ? ((price - o) / o) * 100 : 0;
  };

  const tickers = useMemo(
    () => computeTickers(playersQ.data ?? []),
    [playersQ.data],
  );

  const players = useMemo(() => {
    let p = playersQ.data ?? [];
    if (q) {
      const needle = q.toLowerCase();
      p = p.filter(
        (x) =>
          x.name.toLowerCase().includes(needle) ||
          x.team?.toLowerCase().includes(needle) ||
          (tickers.get(x.id) ?? "").toLowerCase().includes(needle),
      );
    }
    switch (filter) {
      case "Hottest Risers":
        p = [...p].sort((a, b) => intraPct(b.id, b.price) - intraPct(a.id, a.price));
        break;
      case "Top Fallers":
        p = [...p].sort((a, b) => intraPct(a.id, a.price) - intraPct(b.id, b.price));
        break;
      case "Guards":
        p = p.filter((x) => x.position?.includes("G"));
        break;
      case "Forwards":
        p = p.filter((x) => x.position?.includes("F"));
        break;
      case "Centers":
        p = p.filter((x) => x.position?.includes("C"));
        break;
    }
    return p;
     // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playersQ.data, filter, q, openMap, tickers]);

  return (
    <AppShell title="Market">
      <div className="relative mb-4">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search players or teams"
          className="w-full rounded-2xl bg-surface border border-border pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 mb-4 scrollbar-none">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              filter === f
                ? "bg-primary text-primary-foreground"
                : "glass text-muted-foreground hover:text-foreground"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        {playersQ.isLoading && (
          <>
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 glass rounded-2xl px-4 py-3 animate-pulse">
                <div className="size-10 rounded-full bg-surface-2" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-32 bg-surface-2 rounded" />
                  <div className="h-2 w-20 bg-surface-2 rounded" />
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="h-3 w-16 bg-surface-2 rounded" />
                  <div className="h-2 w-10 bg-surface-2 rounded" />
                </div>
              </div>
            ))}
          </>
        )}
        {!playersQ.isLoading && players.length === 0 && (
          <div className="text-center text-sm text-muted-foreground py-12">No players match.</div>
        )}
        {players.map((p) => (
          <Link
            key={p.id}
            to="/player/$id"
            params={{ id: p.id }}
            className="flex items-center gap-3 glass rounded-2xl px-4 py-3 hover:bg-surface-2 transition"
          >
            <PlayerJersey name={p.name} team={p.team} className="size-14 shrink-0 rounded-2xl bg-surface-2" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <div className="font-mono font-bold tracking-wider truncate">
                  {(p as { ticker?: string | null }).ticker ?? tickers.get(p.id) ?? "—"}
                </div>
                {heatSet.has(p.id) && <HeatCheckBadge compact />}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {p.name}
              </div>
            </div>
            <div className="text-right">
              <div className="font-semibold num">{formatCurrency(p.price)}</div>
              {(() => {
                const pct = intraPct(p.id, p.price);
                const up = pct >= 0;
                return (
                  <div className={`text-xs font-medium flex items-center justify-end gap-0.5 ${up ? "ticker-up" : "ticker-down"}`}>
                    {up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                    {formatPct(pct)}
                  </div>
                );
              })()}
            </div>
          </Link>
        ))}
      </div>
      <SimulationDisclaimer />
    </AppShell>
  );
}
