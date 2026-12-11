import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { ArrowUpRight, ArrowDownRight, ExternalLink } from "lucide-react";
import { Browser } from "@capacitor/browser";
import { AppShell } from "@/components/AppShell";
import { SkeletonCard, SkeletonRow } from "@/components/Loading";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PlayerJersey } from "@/components/PlayerJersey";
import { SimulationDisclaimer } from "@/components/SimulationDisclaimer";
import { callEdge } from "@/lib/api";
import { useDailyOpens } from "@/hooks/use-daily-opens";
import { formatCurrency, formatPct } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard · EBK" }] }),
  component: Dashboard,
});

interface Article { title: string; link: string; description: string; pubDate: string; image: string | null; }

type PortfolioChartPoint = { t: number; v: number };

function startOfLocalDayMs() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

type RangeKey = "1D" | "1W" | "1M" | "1Y" | "Max";

function rangeStartMs(range: RangeKey) {
  if (range === "1D") return startOfLocalDayMs();
  if (range === "1W") return Date.now() - 7 * 24 * 3600 * 1000;
  if (range === "1M") return Date.now() - 30 * 24 * 3600 * 1000;
  if (range === "1Y") return Date.now() - 365 * 24 * 3600 * 1000;
  return null;
}

function portfolioRangeLabel(range: RangeKey) {
  if (range === "1W") return "this week";
  if (range === "1M") return "this month";
  if (range === "1Y") return "this year";
  if (range === "Max") return "all time";
  return "today";
}

// PostgREST caps every response (1000 rows by default), so long ranges must be
// fetched page by page or the newest rows silently go missing.
async function fetchAllPages<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  pageSize = 1000,
  maxPages = 40,
): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < maxPages; i++) {
    const { data, error } = await build(i * pageSize, i * pageSize + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    out.push(...data);
    if (data.length < pageSize) break;
  }
  return out;
}

function Dashboard() {
  const { user } = useAuth();
  const opens = useDailyOpens();

  const profileQ = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      let { data, error } = await supabase.from("profiles").select("*").eq("id", user!.id).maybeSingle();
      if (!data && !error) {
        const username = user!.email?.split("@")[0] ?? "player";
        ({ data, error } = await supabase.from("profiles").insert({ id: user!.id, username, balance: 10000 }).select("*").single());
      }
      if (error) throw error;
      return data;
    },
  });

  const portfolioQ = useQuery({
    queryKey: ["portfolio", user?.id],
    enabled: !!user,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      const { data, error } = await supabase.from("portfolios").select("*, players(*)").eq("user_id", user!.id);
      if (error) throw error;
      return data;
    },
  });

  // 1D / 1W / 1M read the hourly price_history table (kept 90 days).
  // 1Y / Max read price_history_daily (one closing price per player per day).
  const RANGES = [
    { key: "1D" },
    { key: "1W" },
    { key: "1M" },
    { key: "1Y" },
    { key: "Max" },
  ] as const;
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("1D");

  const newsQ = useQuery({
    queryKey: ["news"],
    queryFn: async () => (await callEdge<{ articles: Article[] }>("news-feed")).articles ?? [],
    staleTime: 5 * 60 * 1000,
  });

  const { totalValue, costBasis } = useMemo(() => {
    const items = portfolioQ.data ?? [];
    let v = 0, c = 0;
    for (const it of items) {
      const price = it.players?.price ?? 0;
      v += price * it.shares_owned;
      c += it.average_buy_price * it.shares_owned;
    }
    return { totalValue: v, costBasis: c };
  }, [portfolioQ.data]);

  const balance = Number(profileQ.data?.balance ?? 0);
  const netWorth = balance + totalValue;

  // Earliest day we have any price data for. Ranges never start before it,
  // so a long range can't show flat, made-up data from before tracking began.
  const floorQ = useQuery({
    queryKey: ["price-history-floor"],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("price_history_daily")
        .select("day")
        .order("day", { ascending: true })
        .limit(1);
      const d = data?.[0]?.day as string | undefined;
      return d ? Date.parse(`${d}T00:00:00Z`) : null;
    },
  });
  const floorMs = floorQ.data ?? null;

  // Every range is clamped forward to (a) when the account was created and
  // (b) the earliest price data we have.
  const historyStartMs = useMemo(() => {
    const created = profileQ.data?.created_at ? new Date(profileQ.data.created_at).getTime() : null;
    let start: number | null = range === "Max" ? null : rangeStartMs(range);
    // Longer ranges start no earlier than account creation. 1D is the exception:
    // it always starts at midnight, so a brand-new account shows a flat line at
    // its starting cash behind the first trade. Starting at the creation time
    // left only a few invisible minutes of line before the trade, which looked
    // like a lone spike.
    if (range !== "1D" && created != null && (start == null || created > start)) start = created;
    if (floorMs != null && (start == null || floorMs > start)) start = floorMs;
    return start;
  }, [range, profileQ.data?.created_at, floorMs]);

  // Historical trades — used to reconstruct past holdings & cash so buying a new
  // stock today doesn't retroactively "give" you those shares at earlier prices.
  const txQ = useQuery({
    queryKey: ["dashboard-tx", user?.id, range],
    enabled: !!user,
    refetchInterval: 15_000,
    queryFn: async () => {
      return fetchAllPages<any>((from, to) => {
        let q = supabase
          .from("transaction_history")
          .select("player_id, type, shares, total_cost, created_at")
          .eq("user_id", user!.id);
        if (historyStartMs != null) q = q.gte("created_at", new Date(historyStartMs).toISOString());
        return q.order("created_at", { ascending: true }).range(from, to);
      });
    },
  });

  // IMPORTANT: this must include every player who was EVER held during this
  // period, not just players still currently held. Fully selling a position
  // removes its row from `portfolios`, and if this list only reflected
  // current holdings, price history for that player would stop being
  // fetched entirely — retroactively zeroing out its contribution to the
  // chart for the ENTIRE period, including the time before the sale, when
  // it was genuinely worth real money. That's what caused the whole graph
  // to reshape on every sell.
  const portfolioPlayerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const p of portfolioQ.data ?? []) if (p.player_id) ids.add(p.player_id);
    for (const t of txQ.data ?? []) if (t.player_id) ids.add(t.player_id);
    return Array.from(ids).sort();
  }, [portfolioQ.data, txQ.data]);

  const fromDaily = range === "1Y" || range === "Max";

  const portfolioHistoryQ = useQuery({
    queryKey: ["portfolio-price-history", user?.id, range, historyStartMs, portfolioPlayerIds.join(",")],
    enabled: !!user && portfolioPlayerIds.length > 0,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    queryFn: async () => {
      if (fromDaily) {
        const startDay = historyStartMs != null ? new Date(historyStartMs).toISOString().slice(0, 10) : null;
        const rows = await fetchAllPages<{ player_id: string; price: number; day: string }>((from, to) => {
          let q = (supabase as any)
            .from("price_history_daily")
            .select("player_id, price, day")
            .in("player_id", portfolioPlayerIds);
          if (startDay) q = q.gte("day", startDay);
          // Only finished days. Today's row is stamped 23:59:59 UTC, which can be
          // in the future and holds an older price, and it caused a phantom point
          // just after a purchase on the 1Y and Max charts.
          q = q.lt("day", new Date().toISOString().slice(0, 10));
          return q.order("day", { ascending: true }).order("player_id", { ascending: true }).range(from, to);
        });
        return rows.map((r) => ({ player_id: r.player_id, price: r.price, recorded_at: `${r.day}T23:59:59Z` }));
      }
      return fetchAllPages<{ player_id: string; price: number; recorded_at: string }>((from, to) => {
        let q = supabase
          .from("price_history")
          .select("player_id, price, recorded_at")
          .in("player_id", portfolioPlayerIds);
        if (historyStartMs != null) q = q.gte("recorded_at", new Date(historyStartMs).toISOString());
        return q
          .order("recorded_at", { ascending: true })
          .order("player_id", { ascending: true })
          .range(from, to);
      });
    },
  });

  useEffect(() => {
    if (!user || !profileQ.data || portfolioQ.isLoading) return;
    supabase.from("net_worth_history").insert({ user_id: user.id, net_worth: netWorth }).then(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profileQ.data?.id, netWorth]);

  const chartData = useMemo(() => {
    const now = Date.now();
    const currentHoldings = (portfolioQ.data ?? [])
      .map((p) => ({
        id: p.player_id,
        shares: Number(p.shares_owned),
        livePrice: Number(p.players?.price ?? 0),
      }))
      .filter((p) => p.id);

    const txs = (txQ.data ?? []).map((t) => ({
      player_id: t.player_id as string,
      type: t.type as "BUY" | "SELL",
      shares: Number(t.shares),
      total: Number(t.total_cost),
      t: new Date(t.created_at).getTime(),
    }));

    // Roll back txs (that occurred after historyStartMs) from present state
    // to reach shares/cash at the start of the range.
    const shares = new Map<string, number>();
    for (const h of currentHoldings) shares.set(h.id, h.shares);
    let cash = balance;
    for (let i = txs.length - 1; i >= 0; i--) {
      const tx = txs[i];
      if (tx.type === "BUY") {
        shares.set(tx.player_id, (shares.get(tx.player_id) ?? 0) - tx.shares);
        cash += tx.total;
      } else {
        shares.set(tx.player_id, (shares.get(tx.player_id) ?? 0) + tx.shares);
        cash -= tx.total;
      }
    }

    // Prices — seed from live (current holdings only), then earliest
    // historical price per player from portfolioHistoryQ, which now
    // correctly includes previously-held-but-since-sold players too.
    const prices = new Map<string, number>();
    for (const h of currentHoldings) prices.set(h.id, h.livePrice);
    const priceRows = (portfolioHistoryQ.data ?? [])
      .map((p) => ({
        kind: "price" as const,
        player_id: p.player_id,
        t: new Date(p.recorded_at).getTime(),
        price: Number(p.price),
      }))
      .filter((r) => historyStartMs == null || r.t >= historyStartMs);
    const firstPrice = new Map<string, number>();
    for (const r of priceRows) if (!firstPrice.has(r.player_id)) firstPrice.set(r.player_id, r.price);
    for (const [id, pr] of firstPrice) prices.set(id, pr);

    const value = () => {
      let v = cash;
      for (const [id, sh] of shares) v += sh * (prices.get(id) ?? 0);
      return v;
    };

    type Event =
      | { kind: "price"; t: number; player_id: string; price: number }
      | { kind: "tx"; t: number; player_id: string; type: "BUY" | "SELL"; shares: number; total: number };
    const events: Event[] = [
      ...priceRows,
      ...txs.map((tx) => ({ kind: "tx" as const, t: tx.t, player_id: tx.player_id, type: tx.type, shares: tx.shares, total: tx.total })),
    ].sort((a, b) => a.t - b.t);

    const pts: PortfolioChartPoint[] = [];
    const startMs = historyStartMs ?? (events[0]?.t ?? now);
    pts.push({ t: startMs, v: value() });

    for (const ev of events) {
      if (ev.t < startMs) continue;
      if (ev.kind === "price") {
        prices.set(ev.player_id, ev.price);
      } else {
        // Hold the pre-trade value flat right up to the moment of the trade,
        // so the line steps at the trade instead of sloping toward it.
        const prev = pts[pts.length - 1];
        if (prev && prev.t < ev.t - 1000) pts.push({ t: ev.t - 1000, v: value() });
        // A trade must be net-neutral on net worth: this must be the EXACT
        // inverse of the rollback step above, which used tx.total (the real
        // dollar amount charged). Using a reconstructed market price here
        // instead (as this used to) can differ from tx.total by a small
        // amount, producing a phantom dip/spike in the chart right at the
        // trade timestamp even though nothing actually happened to net worth.
        // Also seed/update this player's price with what was ACTUALLY paid
        // in this transaction. Without this, a first-time purchase of a
        // stock has nothing but an old, unrelated price_history snapshot to
        // value it with until the next real price tick arrives — producing
        // a phantom dip/spike right at the trade moment even though you
        // paid (or received) fair market value for it.
        const effectivePrice = ev.shares > 0 ? ev.total / ev.shares : (prices.get(ev.player_id) ?? 0);
        if (ev.type === "BUY") {
          shares.set(ev.player_id, (shares.get(ev.player_id) ?? 0) + ev.shares);
          cash -= ev.total;
        } else {
          shares.set(ev.player_id, (shares.get(ev.player_id) ?? 0) - ev.shares);
          cash += ev.total;
        }
        prices.set(ev.player_id, effectivePrice);
      }
      const v = value();
      const last = pts[pts.length - 1];
      if (last && last.t === ev.t) last.v = v;
      else pts.push({ t: ev.t, v });
    }

    for (const h of currentHoldings) prices.set(h.id, h.livePrice);
    const liveT = range === "1D" ? Math.min(now, startOfLocalDayMs() + 24 * 3600 * 1000) : now;
    // Always finish the line at "now". The old code skipped this when the
    // value hadn't changed, which left a brand-new account (no trades yet)
    // with a single point, so no line was drawn at all.
    const last = pts[pts.length - 1];
    if (pts.length > 1 && Math.abs(last.t - liveT) <= 60_000) {
      last.v = netWorth;
    } else if (liveT > last.t) {
      pts.push({ t: liveT, v: netWorth });
    }
    if (pts.length < 2) pts.push({ t: pts[0].t + 60_000, v: netWorth });
    return pts;
  }, [balance, historyStartMs, netWorth, portfolioHistoryQ.data, portfolioQ.data, range, txQ.data]);

  const periodBaseline = chartData[0]?.v ?? netWorth;
  const periodDelta = netWorth - periodBaseline;
  const periodPct = periodBaseline > 0 ? (periodDelta / periodBaseline) * 100 : 0;
  const up = periodDelta >= 0;

  const loading = profileQ.isLoading || portfolioQ.isLoading;
  const lineColor = up ? "#22c55e" : "#ef4444";

  return (
    <AppShell title="EBK">
      {loading ? (
        <SkeletonCard className="h-80 mb-6" />
      ) : (
        <div className="mb-6">
          <div className="text-xs text-muted-foreground uppercase tracking-widest">Portfolio Value</div>
          <div className="mt-1 text-[44px] font-bold tracking-tight num leading-none">{formatCurrency(netWorth)}</div>
          <div className={`mt-2 flex items-center gap-1.5 text-sm font-semibold ${up ? "ticker-up" : "ticker-down"}`}>
            {up ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
            <span className="num">{up ? "+" : ""}{formatCurrency(periodDelta)}</span>
            <span className="num">({formatPct(periodPct)})</span>
            <span className="text-muted-foreground font-normal ml-1">{portfolioRangeLabel(range)}</span>
          </div>

          <div className="mt-3 flex gap-1.5">
            {RANGES.map((r) => (
              <button
                key={r.key}
                onClick={() => setRange(r.key)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${range === r.key ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"}`}
              >
                {r.key}
              </button>
            ))}
          </div>

          <div className="mt-4 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ left: 0, right: 0, top: 8, bottom: 0 }}>
                <ReferenceLine y={periodBaseline} stroke="rgba(255,255,255,0.35)" strokeDasharray="4 4" strokeWidth={1} />
                <Line type="monotone" dataKey="v" stroke={lineColor} strokeWidth={2} dot={false} isAnimationActive={false} />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={(() => {
                    if (range === "1D") {
                      const s = startOfLocalDayMs();
                      return [s, s + 24 * 3600 * 1000];
                    }
                    return ["dataMin", "dataMax"];
                  })()}
                  hide
                />

                <YAxis
                  hide
                  domain={([dataMin, dataMax]: [number, number]) => {
                    // Never zoom in tighter than 1% of the value, so a flat line
                    // stays flat and tiny moves don't look like big spikes.
                    const mid = (dataMin + dataMax) / 2;
                    const span = Math.max(dataMax - dataMin, Math.abs(mid) * 0.01, 1);
                    const pad = span * 0.08;
                    return [mid - span / 2 - pad, mid + span / 2 + pad];
                  }}
                />
                <Tooltip
                  contentStyle={{ background: "#141414", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }}
                  labelFormatter={(t) => new Date(t).toLocaleString()}
                  formatter={(v: number) => [formatCurrency(v), "Net worth"]}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="glass rounded-2xl p-3">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Buying Power</div>
              <div className="mt-0.5 font-semibold num">{formatCurrency(balance)}</div>
            </div>
            <div className="glass rounded-2xl p-3">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Holdings</div>
              <div className="mt-0.5 font-semibold num">{formatCurrency(totalValue)}</div>
            </div>
          </div>
        </div>
      )}

      <section className="mb-6">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Your Holdings</h2>
        {portfolioQ.isLoading ? (
          <div className="space-y-2"><SkeletonRow /><SkeletonRow /></div>
        ) : portfolioQ.data && portfolioQ.data.length > 0 ? (
          <div className="space-y-1.5">
            {portfolioQ.data.map((p) => {
              const pl = p.players;
              if (!pl) return null;
              return (
                <Link
                  key={p.id}
                  to="/player/$id"
                  params={{ id: pl.id }}
                  className="flex items-center gap-3 glass rounded-2xl p-3 hover:bg-surface-2 transition"
                >
                  <PlayerJersey name={pl.name} team={pl.team} className="size-11 shrink-0 rounded-xl bg-surface-2" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate">{pl.name}</div>
                    <div className="text-xs text-muted-foreground">{p.shares_owned} sh · avg {formatCurrency(p.average_buy_price)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold num">{formatCurrency(pl.price * p.shares_owned)}</div>
                    {(() => {
                      const o = opens.data?.get(pl.id);
                      const pct = o && o > 0 ? ((pl.price - o) / o) * 100 : 0;
                      const up = pct >= 0;
                      return (
                        <div className={`text-xs font-medium ${up ? "ticker-up" : "ticker-down"}`}>
                          {formatPct(pct)}
                        </div>
                      );
                    })()}
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <Link to="/marketplace" className="block glass rounded-2xl p-6 text-center hover:bg-surface-2 transition">
            <div className="text-sm font-medium">No positions yet</div>
            <div className="text-xs text-muted-foreground mt-1">Tap to browse the market →</div>
          </Link>
        )}
      </section>

      <section>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-3">Latest NBA News</h2>
        {newsQ.isLoading && <div className="space-y-2"><SkeletonRow /><SkeletonRow /></div>}
        <div className="space-y-2">
          {newsQ.data?.slice(0, 8).map((a: Article, i: number) => (
            <div
              key={i}
              role="link"
              tabIndex={0}
              onClick={() => Browser.open({ url: a.link })}
              onKeyDown={(e) => { if (e.key === "Enter") Browser.open({ url: a.link }); }}
              className="flex gap-3 glass rounded-2xl p-4 hover:bg-surface-2 transition cursor-pointer"
            >
              {a.image ? (
                <img src={a.image} alt="" className="size-16 rounded-xl object-cover" loading="lazy" />
              ) : (
                <div className="size-16 rounded-xl bg-surface-2 flex items-center justify-center text-xs font-bold text-primary">NBA</div>
              )}
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm line-clamp-2">{a.title}</div>
                <div className="mt-1 text-xs text-muted-foreground line-clamp-2">{a.description}</div>
                <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-1">
                  ESPN <ExternalLink className="size-3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
      <SimulationDisclaimer />
    </AppShell>
  );
}
