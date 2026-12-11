import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine } from "recharts";
import { ChevronLeft, TrendingUp, TrendingDown, Info, Shield, Target, ArrowDownLeft, X } from "lucide-react";
import { toast } from "sonner";
import { FullPageLoader } from "@/components/Loading";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { HeatCheckBadge } from "@/components/HeatCheckBadge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { executeBuy, executeSell } from "@/lib/api";
import { formatCurrency, formatCompact, formatPct } from "@/lib/format";
import { PlayerJersey } from "@/components/PlayerJersey";
import { SimulationDisclaimer } from "@/components/SimulationDisclaimer";
import { useDailyOpens } from "@/hooks/use-daily-opens";

export const Route = createFileRoute("/_authenticated/player/$id")({
  head: () => ({ meta: [{ title: "Player · YKB" }] }),
  component: PlayerPage,
});

const RANGES = [
  { key: "1D", hours: 24 },
  { key: "1W", hours: 24 * 7 },
  { key: "1M", hours: 24 * 30 },
  { key: "1Y", hours: 24 * 365 },
  { key: "Max", hours: null },
] as const;

function startOfLocalDayMs() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start.getTime();
}

function selectedRangeStartMs(range: (typeof RANGES)[number]["key"]) {
  if (range === "1D") return startOfLocalDayMs();
  const hours = RANGES.find((r) => r.key === range)!.hours;
  return hours ? Date.now() - hours * 60 * 60 * 1000 : null;
}

// Educational copy — Wall Street terminology (in-depth, with examples & analogies)
const GLOSSARY: Record<string, { title: string; body: string }> = {
  "Market Cap": {
    title: "Market Capitalization",
    body: "Market cap = current share price × total shares outstanding. It's the market's real-time verdict on what the whole company is worth. Example: if a player trades at $250 with 1,000,000 shares, their market cap is $250M. Analogy: it's the sticker price on the entire team, not just one player card. Large caps (>$10B in real markets) are perceived as stable blue-chips; small caps have more upside but whip around harder on news.",
  },
  "52W High": {
    title: "52-Week High",
    body: "The single highest price the stock has touched in the past 365 days. Traders treat a break above the 52W high as a bullish momentum signal — 'the highest anyone has ever paid, and now someone paid more.' Example: Curry stock traded between $180 and $340 last year; $340 is the 52W high. If it prints $341 tomorrow on strong playoff performance, breakout traders pile in. Analogy: the personal best on a running app — every step past it is a new record.",
  },
  "52W Low": {
    title: "52-Week Low",
    body: "The lowest price over the past year. Value investors hunt near 52W lows looking for oversold names (think: 'buying a designer jacket on final clearance'), but 'catching a falling knife' is a common trap — cheap can get cheaper. Example: a player recovering from an ACL tear may keep making new 52W lows for months before demand returns. Always confirm the down-trend is exhausted before buying the dip.",
  },
  "Beta": {
    title: "Beta (β)",
    body: "How much a stock moves relative to the whole market. β=1.0 means it moves in lockstep with the market; β=1.5 means when the market goes up 1%, this stock tends to go up 1.5% (and drops 1.5% when the market drops 1%). β<1 is defensive. Example: a role-player veteran might have β=0.6 (steady), while a rookie phenom might have β=1.8 (huge swings on every game). Analogy: β is a stock's 'volatility gearing' — higher gear, bigger gains and bigger crashes.",
  },
  "Dividend Yield": {
    title: "Dividend Yield",
    body: "Annualized dividend payments ÷ current price, shown as a %. It's the 'interest rate' a stock pays you just for holding it. Example: a $100 stock paying $4/year in dividends yields 4%. A yield that suddenly spikes (say, 12%) is usually a red flag — either the price crashed or the market thinks the dividend is about to be cut. Analogy: it's rent income from an apartment you own vs. hoping the apartment's price goes up.",
  },
  "P/E Ratio": {
    title: "Price-to-Earnings (P/E)",
    body: "P/E = share price ÷ earnings per share. It answers: 'how many dollars am I paying today for $1 of the company's annual profit?' Example: a stock at $30 with $2 EPS has a P/E of 15 — you pay $15 for every $1 of yearly profit. High P/E (30+) = the market expects fast growth; low P/E (<10) = pessimism or a mature, slow-growing business. Analogy: it's the price of a lemonade stand divided by how much profit it makes each summer — always compare against other lemonade stands, not against a bakery.",
  },
  "Avg Price Paid": {
    title: "Average Cost Basis",
    body: "Your volume-weighted average purchase price across every share you own of this player. Example: buy 5 shares at $100, then 5 shares at $120 → cost basis is $110. If the current price is $130, your unrealized gain is ($130 − $110) × 10 = $200. This is the number the IRS uses to compute capital gains when you sell. Analogy: the average price per gallon across every fill-up on a road trip — some cheap, some expensive.",
  },
};

const ORDER_INFO: Record<
  "STOP_LOSS" | "STOP_LIMIT" | "TAKE_PROFIT" | "LIMIT_BUY" | "SHORT",
  { title: string; body: string }
> = {
  STOP_LOSS: {
    title: "Stop-Loss Order",
    body: "A pre-set sell order placed BELOW the current price. If the stock falls to your trigger, it becomes a MARKET order and sells at whatever price is available next. Requires: trigger price + shares (that's it). Example: you own a player at $100 and set a stop-loss at $90 — if price prints $89.50, all your shares dump at ~$89 (or possibly worse in a fast-moving 'gap down'). Pros: caps your loss, removes emotion. Cons: a brief 'wick' can stop you out right before the price rebounds. Analogy: it's an ejector seat — pulls the cord automatically when you can't watch the screen.",
  },
  STOP_LIMIT: {
    title: "Stop-Limit Order",
    body: "Like a stop-loss, but instead of selling at any market price once triggered, it becomes a LIMIT order that won't fill worse than your specified limit. Requires: trigger price + LIMIT price + shares. Example: trigger $90, limit $88 — if the stock drops to $90, an order to sell 'at $88 or better' is placed. If the stock skips straight to $85 (gap down), your order sits unfilled at $88. Pros: no bad fills. Cons: in a crash, you may not sell at all. Analogy: 'sell my house if it drops to $500K, but never for less than $490K.'",
  },
  TAKE_PROFIT: {
    title: "Take-Profit Order (Limit Sell)",
    body: "A pre-set sell trigger placed ABOVE the current price to lock in gains automatically. Requires: trigger price + shares. Example: you own a player at $100, set a take-profit at $130 — if the price rallies to $130, your shares auto-sell. Combined with a stop-loss below, it's called a 'bracket order' and is how professional traders sleep at night. Analogy: 'wake me up and cash me out when I've made 30%.'",
  },
  LIMIT_BUY: {
    title: "Limit-Buy Order",
    body: "A pre-set BUY order that only fills at or below your specified price. Requires: limit price + shares. Example: current price $100, you place a limit-buy at $92 — if the stock dips to $92 or lower, you get filled at $92 (or better). If it never dips, nothing happens. Pros: you never overpay. Cons: you may miss the trade entirely. Analogy: bidding on eBay with a max bid — you win only if the price comes to you.",
  },
  SHORT: {
    title: "Short Selling",
    body: "You BORROW shares from the broker, sell them at the current price, and later buy them back to return them. You profit if the price drops — sell high, buy low, backwards. Requires: shares + entry price + COLLATERAL (margin) locked to cover potential losses + (strongly recommended) a stop-loss ABOVE entry. Example: short 10 shares at $100 → you pocket $1,000. If price drops to $80, you buy back for $800 → $200 profit. But if it rockets to $150, you owe $500. Losses are theoretically UNLIMITED because a stock can rise forever, so you must post collateral and cap your risk with a stop. Analogy: it's like renting a bike, selling it, and hoping the same model gets cheaper before you have to give one back.",
  },
};



type OrderKind = "STOP_LOSS" | "STOP_LIMIT" | "TAKE_PROFIT" | "LIMIT_BUY" | "SHORT";
type PendingOrder = {
  id: string;
  player_id: string;
  kind: OrderKind;
  trigger_price: number;
  limit_price: number | null;
  shares: number;
  time_in_force: "GTC" | "DAY";
  expires_at: string | null;
  status: string;
  created_at: string;
};

const NEEDS_LIMIT: Record<OrderKind, boolean> = {
  STOP_LOSS: false, STOP_LIMIT: true, TAKE_PROFIT: false, LIMIT_BUY: true, SHORT: false,
};

function PlayerPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const opens = useDailyOpens();
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("1D");
  const [drawer, setDrawer] = useState<null | "BUY" | "SELL">(null);
  const [shares, setShares] = useState<number>(1);
  const [dollarAmount, setDollarAmount] = useState<string>("");
  const [inputMode, setInputMode] = useState<"SHARES" | "DOLLARS">("SHARES");
  const [thesis, setThesis] = useState("");
  const [busy, setBusy] = useState(false);
  const [edu, setEdu] = useState<{ title: string; body: string } | null>(null);
  const [advanced, setAdvanced] = useState<null | OrderKind>(null);
  const [orderShares, setOrderShares] = useState(1);
  const [orderTrigger, setOrderTrigger] = useState("");
  const [orderLimit, setOrderLimit] = useState("");
  const [tif, setTif] = useState<"GTC" | "DAY">("GTC");


  const playerQ = useQuery({
    queryKey: ["player", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("players").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });

  const historyQ = useQuery({
    queryKey: ["history", id, range],
    queryFn: async (): Promise<{ price: number; recorded_at: string }[]> => {
      const startMs = selectedRangeStartMs(range);
      if (range === "1Y" || range === "Max") {
        // Long ranges use the daily table (one closing price per day, finished
        // days only). The hourly table only keeps 90 days and a single request
        // is capped at 1000 rows.
        let dq = (supabase as any)
          .from("price_history_daily")
          .select("price, day")
          .eq("player_id", id)
          .lt("day", new Date().toISOString().slice(0, 10));
        if (startMs != null) dq = dq.gte("day", new Date(startMs).toISOString().slice(0, 10));
        const { data: dRows, error: dErr } = await dq.order("day", { ascending: true }).limit(1000);
        if (dErr) throw dErr;
        return (dRows ?? []).map((r: { price: number; day: string }) => ({
          price: r.price,
          recorded_at: `${r.day}T23:59:59Z`,
        }));
      }
      let query = supabase.from("price_history").select("price, recorded_at").eq("player_id", id);
      if (startMs != null) query = query.gte("recorded_at", new Date(startMs).toISOString());
      const { data, error } = await query.order("recorded_at", { ascending: true });
      if (error) throw error;
      return data;
    },
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });

  const holdingQ = useQuery({
    queryKey: ["holding", user?.id, id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("portfolios").select("*").eq("user_id", user!.id).eq("player_id", id).maybeSingle();
      return data;
    },
  });

  // Today's trades in this player, so "Today's return" only counts price
  // moves AFTER you bought (shares bought today start from your buy price,
  // not from this morning's open).
  const todayTxQ = useQuery({
    queryKey: ["holding-tx-today", user?.id, id, new Date().toDateString()],
    enabled: !!user,
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("transaction_history")
        .select("type, shares, total_cost, created_at")
        .eq("user_id", user!.id)
        .eq("player_id", id)
        .gte("created_at", new Date(startOfLocalDayMs()).toISOString());
      if (error) throw error;
      return data ?? [];
    },
  });

  const profileQ = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      let { data, error } = await supabase.from("profiles").select("balance").eq("id", user!.id).maybeSingle();
      if (!data && !error) {
        ({ data } = await supabase.from("profiles").insert({ id: user!.id, username: user!.email?.split("@")[0] ?? "player", balance: 10000 }).select("balance").single());
      }
      return data;
    },
  });

  // Full portfolio (for diversity %)
  const portfolioAllQ = useQuery({
    queryKey: ["portfolio-all", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("portfolios").select("shares_owned, players(price)").eq("user_id", user!.id);
      return data ?? [];
    },
  });

  const chartData = useMemo(() => {
    const startMs = selectedRangeStartMs(range);
    const pts = (historyQ.data ?? [])
      .map((p) => ({
        t: new Date(p.recorded_at).getTime(),
        v: Number(p.price),
      }))
      .filter((p) => startMs == null || p.t >= startMs);
    if (range === "1D" && startMs != null && pts.length && pts[0].t > startMs) {
      pts.unshift({ t: startMs, v: pts[0].v });
    }
    // Always end the series at the live current price so the graph direction
    // matches the % label (which uses player.price).
    const live = playerQ.data?.price;
    if (live != null) {
      const last = pts[pts.length - 1];
      const now = Date.now();
      const t = range === "1D" ? Math.min(now, startOfLocalDayMs() + 24 * 3600 * 1000) : now;
      if (!last || Math.abs(last.t - t) > 60_000 || last.v !== live) {
        pts.push({ t, v: Number(live) });
      }
    }
    return pts;
  }, [historyQ.data, playerQ.data?.price, range]);

  // Period open = first price in the currently-selected range.
  const periodOpen = useMemo(() => (chartData.length ? chartData[0].v : null), [chartData]);

  const RANGE_LABELS: Record<(typeof RANGES)[number]["key"], string> = {
    "1D": "today",
    "1W": "this week",
    "1M": "this month",
    "1Y": "this year",
    "Max": "all time",
  };

  const player = playerQ.data;
  const holding = holdingQ.data;
  // Derived trade sizing — supports both "N shares" and "$X worth" modes.
  const effectiveShares = useMemo(() => {
    if (inputMode === "SHARES") return Math.max(0, Number(shares) || 0);
    const amt = parseFloat(dollarAmount);
    if (!player || !amt || amt <= 0 || player.price <= 0) return 0;
    return Math.round((amt / player.price) * 10000) / 10000; // 4-decimal precision
  }, [inputMode, shares, dollarAmount, player]);
  const total = player ? player.price * effectiveShares : 0;
  const cashOk = (profileQ.data?.balance ?? 0) >= total;

  // Pending orders from DB
  const ordersQ = useQuery({
    queryKey: ["pending_orders", user?.id, id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pending_orders")
        .select("*")
        .eq("user_id", user!.id)
        .eq("player_id", id)
        .eq("status", "OPEN")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as PendingOrder[];
    },
  });
  const myOrders = ordersQ.data ?? [];

  // Watch pending orders against live price (client-side trigger detection)
  useEffect(() => {
    if (!player || !myOrders.length) return;
    (async () => {
      for (const o of myOrders) {
        const trig = Number(o.trigger_price);
        const fired =
          (o.kind === "STOP_LOSS" && player.price <= trig) ||
          (o.kind === "STOP_LIMIT" && player.price <= trig) ||
          (o.kind === "TAKE_PROFIT" && player.price >= trig) ||
          (o.kind === "LIMIT_BUY" && player.price <= trig) ||
          (o.kind === "SHORT" && player.price >= trig);
        if (!fired) continue;
        await supabase
          .from("pending_orders")
          .update({ status: "FILLED", filled_at: new Date().toISOString(), fill_price: player.price })
          .eq("id", o.id);
        toast.message(`${o.kind.replace("_", " ")} triggered at ${formatCurrency(player.price)} — ${o.shares} sh`);
      }
      qc.invalidateQueries({ queryKey: ["pending_orders"] });
    })();
  }, [player, myOrders, qc]);

  const heatQ = useQuery({
    queryKey: ["heat", id],
    queryFn: async () => {
      const { data } = await supabase
        .from("heat_check_events")
        .select("*")
        .eq("player_id", id)
        .gt("active_until", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  async function submit() {
    if (!drawer || !player) return;
    if (effectiveShares <= 0) { toast.error("Enter an amount"); return; }
    setBusy(true);
    try {
      if (drawer === "BUY") await executeBuy(player.id, effectiveShares, thesis);
      else await executeSell(player.id, effectiveShares, thesis);
      const shareLabel = effectiveShares === 1 ? "share" : "shares";
      const displayShares = Number.isInteger(effectiveShares) ? effectiveShares.toString() : effectiveShares.toFixed(4);
      toast.success(`${drawer === "BUY" ? "Bought" : "Sold"} ${displayShares} ${shareLabel}`);
      setDrawer(null);
      setShares(1);
      setDollarAmount("");
      setThesis("");
      qc.invalidateQueries();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function placeOrder() {
    if (!player || !advanced || !user) return;
    const trig = parseFloat(orderTrigger);
    if (!trig || trig <= 0) { toast.error("Enter a valid trigger price"); return; }
    if (orderShares <= 0) { toast.error("Shares must be > 0"); return; }
    const needsLimit = NEEDS_LIMIT[advanced];
    const lim = needsLimit ? parseFloat(orderLimit) : null;
    if (needsLimit && (!lim || lim <= 0)) { toast.error("Enter a valid limit price"); return; }
    const collateral = advanced === "SHORT" ? trig * orderShares * 1.5 : 0; // 150% margin
    const expiresAt = tif === "DAY" ? new Date(Date.now() + 24 * 3600 * 1000).toISOString() : null;
    const { error } = await supabase.from("pending_orders").insert({
      user_id: user.id, player_id: player.id, kind: advanced,
      trigger_price: trig, limit_price: lim, shares: orderShares,
      time_in_force: tif, expires_at: expiresAt, collateral_locked: collateral,
    });
    if (error) { toast.error(error.message); return; }
    toast.success(`${advanced.replace("_", " ").toLowerCase()} order placed @ ${formatCurrency(trig)}`);
    setAdvanced(null); setOrderShares(1); setOrderTrigger(""); setOrderLimit(""); setTif("GTC");
    qc.invalidateQueries({ queryKey: ["pending_orders"] });
  }

  async function cancelOrder(orderId: string) {
    await supabase.from("pending_orders").update({ status: "CANCELLED" }).eq("id", orderId);
    toast.success("Order cancelled");
    qc.invalidateQueries({ queryKey: ["pending_orders"] });
  }

  if (!player) return <FullPageLoader />;

  const dayOpen = periodOpen;
  const periodDelta = dayOpen != null ? player.price - dayOpen : 0;
  const intradayPct = dayOpen && dayOpen > 0 ? (periodDelta / dayOpen) * 100 : 0;
  const up = dayOpen != null ? periodDelta >= 0 : player.change_percentage >= 0;
  const periodLabel = RANGE_LABELS[range];
  const seed = player.name.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const beta = (0.75 + (seed % 90) / 100).toFixed(2);
  const dividendYield = `${((seed % 35) / 10).toFixed(1)}%`;
  const peRatio = (14 + (seed % 24)).toFixed(1);


  return (
    <div className="min-h-screen pb-32">
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/70 border-b border-border">
        <div className="mx-auto max-w-2xl flex items-center px-4 py-3">
          <button onClick={() => navigate({ to: "/marketplace" })} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4" /> Back
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6">
        <div className="flex items-center gap-4 mb-6">
          <PlayerJersey name={player.name} team={player.team} className="size-20 shrink-0 rounded-2xl bg-surface-2" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight truncate">{player.name}</h1>
            <div className="text-sm text-muted-foreground">{player.team} · {player.position}</div>
            {heatQ.data && (
              <div className="mt-2">
                <HeatCheckBadge />
              </div>
            )}
          </div>
        </div>

        <div className="text-xs uppercase tracking-widest text-muted-foreground">Last Trade</div>
        <div className="text-5xl font-bold tracking-tight num">{formatCurrency(player.price)}</div>
        <div className={`mt-1 flex items-center gap-1 font-semibold ${up ? "ticker-up" : "ticker-down"}`}>
          {up ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
          {formatPct(intradayPct)} <span className="text-muted-foreground text-xs font-normal ml-1">{periodLabel}</span>
        </div>

        <div className="flex gap-2 mt-6 mb-2">
          {RANGES.map((r) => (
            <button key={r.key} onClick={() => setRange(r.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${range === r.key ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"}`}>
              {r.key}
            </button>
          ))}
        </div>

        <div className="h-64 -mx-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              {periodOpen != null && (
                <ReferenceLine y={periodOpen} stroke="rgba(255,255,255,0.35)" strokeDasharray="4 4" strokeWidth={1} />
              )}
              <Line type="monotone" dataKey="v" stroke={up ? "#22c55e" : "#ef4444"} strokeWidth={2} dot={false} isAnimationActive={false} />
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
              <YAxis hide domain={["dataMin", "dataMax"]} />
              <Tooltip
                contentStyle={{ background: "#141414", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }}
                labelFormatter={(t) => new Date(t).toLocaleString()}
                formatter={(v: number) => [formatCurrency(v), "Price"]}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mt-8 mb-3">Key Metrics</h3>
        <div className="grid grid-cols-2 gap-3">
          <EduStat label="Market Cap" value={`$${formatCompact(player.market_cap)}`} onInfo={setEdu} />
          <EduStat label="52W High" value={formatCurrency(player.high_52w)} onInfo={setEdu} />
          <EduStat label="52W Low" value={formatCurrency(player.low_52w)} onInfo={setEdu} />
          <EduStat label="Beta" value={beta} onInfo={setEdu} />
          <EduStat label="Dividend Yield" value={dividendYield} onInfo={setEdu} />
          <EduStat label="P/E Ratio" value={peRatio} onInfo={setEdu} />
        </div>

        {/* Quick trade */}
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mt-8 mb-3">Trade</h3>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setDrawer("SELL")}
            className="rounded-2xl glass py-3.5 font-semibold border border-border active:scale-[0.98]"
          >
            Sell
          </button>
          <button
            onClick={() => setDrawer("BUY")}
            className="rounded-2xl bg-primary text-primary-foreground py-3.5 font-semibold gold-glow active:scale-[0.98]"
          >
            Buy
          </button>
        </div>

        {/* Advanced order types */}
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mt-8 mb-3">Advanced Orders</h3>
        <div className="grid grid-cols-3 gap-2">
          <AdvancedTile icon={<Shield className="size-4" />} label="Stop Loss"
            onClick={() => { setAdvanced("STOP_LOSS"); setOrderTrigger((player.price * 0.9).toFixed(2)); }}
            onInfo={() => setEdu(ORDER_INFO.STOP_LOSS)} />
          <AdvancedTile icon={<Shield className="size-4" />} label="Stop-Limit"
            onClick={() => { setAdvanced("STOP_LIMIT"); setOrderTrigger((player.price * 0.9).toFixed(2)); setOrderLimit((player.price * 0.88).toFixed(2)); }}
            onInfo={() => setEdu(ORDER_INFO.STOP_LIMIT)} />
          <AdvancedTile icon={<Target className="size-4" />} label="Take Profit"
            onClick={() => { setAdvanced("TAKE_PROFIT"); setOrderTrigger((player.price * 1.15).toFixed(2)); }}
            onInfo={() => setEdu(ORDER_INFO.TAKE_PROFIT)} />
          <AdvancedTile icon={<Target className="size-4" />} label="Limit Buy"
            onClick={() => { setAdvanced("LIMIT_BUY"); setOrderTrigger((player.price * 0.92).toFixed(2)); setOrderLimit((player.price * 0.92).toFixed(2)); }}
            onInfo={() => setEdu(ORDER_INFO.LIMIT_BUY)} />
          <AdvancedTile icon={<ArrowDownLeft className="size-4" />} label="Short Sell"
            onClick={() => { setAdvanced("SHORT"); setOrderTrigger(player.price.toFixed(2)); }}
            onInfo={() => setEdu(ORDER_INFO.SHORT)} />
        </div>

        {myOrders.length > 0 && (
          <div className="mt-4 space-y-2">
            {myOrders.map((o) => (
              <div key={o.id} className="glass rounded-2xl px-4 py-3 flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                    {o.kind.replace("_", " ")} · {o.time_in_force}
                  </div>
                  <div className="text-sm font-semibold num">
                    {o.shares} sh @ {formatCurrency(Number(o.trigger_price))}
                    {o.limit_price != null && <> → lim {formatCurrency(Number(o.limit_price))}</>}
                  </div>
                </div>
                <button onClick={() => cancelOrder(o.id)} className="text-xs text-muted-foreground hover:text-destructive">
                  Cancel
                </button>
              </div>
            ))}
          </div>
        )}


        {holding && holding.shares_owned > 0 && (() => {
          const marketValue = holding.shares_owned * player.price;
          const costBasisTotal = holding.average_buy_price * holding.shares_owned;
          const totalReturn = marketValue - costBasisTotal;
          const totalReturnPct = costBasisTotal > 0 ? (totalReturn / costBasisTotal) * 100 : 0;
          // Today's return = value now - value at this morning's open - money
          // put in today (buys) + money taken out today (sells). Shares bought
          // today therefore start from the price you paid, so a purchase shows
          // 0 until the price actually moves.
          const todayOpen = opens.data?.get(player.id) ?? player.price;
          let boughtShares = 0, soldShares = 0, boughtCost = 0, soldProceeds = 0;
          for (const t of todayTxQ.data ?? []) {
            const sh = Number(t.shares);
            const amt = Number(t.total_cost);
            if (t.type === "BUY") { boughtShares += sh; boughtCost += amt; }
            else { soldShares += sh; soldProceeds += amt; }
          }
          const sharesAtOpen = Math.max(0, holding.shares_owned - boughtShares + soldShares);
          const startValue = sharesAtOpen * todayOpen;
          const todayReturn = marketValue - startValue - (boughtCost - soldProceeds);
          const todayBase = startValue + boughtCost;
          const todayPct = todayBase > 0 ? (todayReturn / todayBase) * 100 : 0;
          const totalPortfolio = (portfolioAllQ.data ?? []).reduce(
            (sum, row: { shares_owned: number; players: { price: number } | null }) =>
              sum + (row.players?.price ?? 0) * row.shares_owned,
            0,
          );
          const diversity = totalPortfolio > 0 ? (marketValue / totalPortfolio) * 100 : 100;
          const todayUp = todayReturn >= 0;
          const totalUp = totalReturn >= 0;
          return (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="glass rounded-2xl p-4">
                <div className="text-xs text-muted-foreground">Your market value</div>
                <div className="mt-1 text-2xl font-bold num">{formatCurrency(marketValue)}</div>
                <div className="mt-4 border-t border-border pt-3 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Today's return</span>
                  <span className={`text-sm font-semibold num ${todayUp ? "ticker-up" : "ticker-down"}`}>
                    {todayUp ? "+" : ""}{formatCurrency(todayReturn)} ({formatPct(todayPct)})
                  </span>
                </div>
                <div className="mt-3 border-t border-border pt-3 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Total return</span>
                  <span className={`text-sm font-semibold num ${totalUp ? "ticker-up" : "ticker-down"}`}>
                    {totalUp ? "+" : ""}{formatCurrency(totalReturn)} ({formatPct(totalReturnPct)})
                  </span>
                </div>
              </div>
              <div className="glass rounded-2xl p-4">
                <div className="text-xs text-muted-foreground">Your average cost</div>
                <div className="mt-1 text-2xl font-bold num">{formatCurrency(holding.average_buy_price)}</div>
                <div className="mt-4 border-t border-border pt-3 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Shares</span>
                  <span className="text-sm font-semibold num">{holding.shares_owned}</span>
                </div>
                <div className="mt-3 border-t border-border pt-3 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Portfolio diversity</span>
                  <span className="text-sm font-semibold num">{diversity.toFixed(2)}%</span>
                </div>
              </div>
            </div>
          );
        })()}
        <SimulationDisclaimer />
      </main>

      {/* Sticky Buy/Sell */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-background/90 backdrop-blur-xl border-t border-border">
        <div className="mx-auto max-w-2xl grid grid-cols-2 gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button onClick={() => setDrawer("SELL")} className="rounded-2xl glass py-3.5 font-semibold border border-border active:scale-[0.98]">Sell</button>
          <button onClick={() => setDrawer("BUY")} className="rounded-2xl bg-primary text-primary-foreground py-3.5 font-semibold gold-glow active:scale-[0.98]">Buy</button>
        </div>
      </div>

      {/* Buy/Sell drawer */}
      {drawer && (
        <div
          className="fixed inset-0 z-50 flex items-end"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
          onClick={() => setDrawer(null)}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full mx-auto max-w-2xl bg-card rounded-t-3xl p-6 border-t border-border animate-in slide-in-from-bottom overflow-y-auto"
            style={{
              paddingBottom: "max(2rem, env(safe-area-inset-bottom))",
              maxHeight: "calc(100dvh - env(safe-area-inset-top))",
            }}
          >
            <div className="size-10 h-1 mx-auto rounded-full bg-border mb-6" />
            <div className="text-xs uppercase tracking-wider text-muted-foreground">{drawer} {player.name}</div>
            <div className="mt-1 text-3xl font-bold num">{formatCurrency(total)}</div>
            <div className="text-sm text-muted-foreground">
              {effectiveShares > 0 ? `${Number.isInteger(effectiveShares) ? effectiveShares : effectiveShares.toFixed(4)} × ${formatCurrency(player.price)}` : `at ${formatCurrency(player.price)}/share`}
            </div>

            {/* Mode toggle: Shares ↔ Dollars (fractional) */}
            <div className="mt-5 grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-2">
              <button
                onClick={() => setInputMode("SHARES")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${inputMode === "SHARES" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                Shares
              </button>
              <button
                onClick={() => setInputMode("DOLLARS")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${inputMode === "DOLLARS" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
              >
                Dollars
              </button>
            </div>

            {inputMode === "SHARES" ? (
              <>
                <div className="mt-5 flex items-center justify-center gap-4 overflow-x-hidden">
                  <button onClick={() => setShares(Math.max(0.25, +(shares - 1).toFixed(4)))} className="size-12 shrink-0 rounded-2xl glass text-xl font-bold">−</button>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0.0001}
                    step="0.0001"
                    value={shares}
                    onChange={(e) => setShares(Math.max(0.0001, parseFloat(e.target.value) || 0))}
                    className="w-28 shrink-0 text-center text-3xl font-bold bg-transparent num focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button onClick={() => setShares(+(shares + 1).toFixed(4))} className="size-12 shrink-0 rounded-2xl glass text-xl font-bold">+</button>
                </div>
                <div className="grid grid-cols-4 gap-2 mt-4">
                  {[0.5, 1, 5, 10].map((n) => (
                    <button key={n} onClick={() => setShares(n)} className="rounded-xl glass py-2 text-sm font-medium">{n}</button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <label className="block mt-5 text-[10px] uppercase tracking-widest text-muted-foreground">Dollar amount</label>
                <div className="mt-2 flex items-center gap-2 rounded-2xl glass px-4 py-3">
                  <span className="text-2xl font-bold text-muted-foreground">$</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0.01}
                    step="0.01"
                    placeholder="0.00"
                    value={dollarAmount}
                    onChange={(e) => setDollarAmount(e.target.value)}
                    className="flex-1 text-2xl font-bold bg-transparent num focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-4 gap-2 mt-3">
                  {[10, 50, 100, 500].map((n) => (
                    <button key={n} onClick={() => setDollarAmount(String(n))} className="rounded-xl glass py-2 text-sm font-medium">${n}</button>
                  ))}
                </div>
                {effectiveShares > 0 && (
                  <div className="mt-2 text-xs text-muted-foreground">≈ {effectiveShares.toFixed(4)} shares</div>
                )}
              </>
            )}
            <label className="block mt-5 text-xs uppercase tracking-wider text-muted-foreground">
              Thesis <span className="normal-case tracking-normal text-muted-foreground/70">(optional, public · 140 chars)</span>
            </label>
            <textarea
              value={thesis}
              maxLength={140}
              onChange={(e) => setThesis(e.target.value)}
              placeholder={drawer === "BUY" ? "Why is this a buy? e.g. Trade rumor bump, matchup, momentum..." : "Why sell now? e.g. Locking gains, injury risk, ceiling hit..."}
              rows={2}
              className="mt-1 w-full rounded-xl bg-surface border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
            <div className="text-[10px] text-muted-foreground text-right mt-1">{thesis.length}/140</div>
            {drawer === "BUY" && effectiveShares > 0 && !cashOk && <div className="mt-4 text-sm text-destructive">Insufficient buying power.</div>}
            {drawer === "SELL" && effectiveShares > 0 && (!holding || holding.shares_owned < effectiveShares) && <div className="mt-4 text-sm text-destructive">You don't own enough shares.</div>}
            <button onClick={submit}
              disabled={busy || profileQ.isLoading || effectiveShares <= 0 || (drawer === "BUY" ? !cashOk : !holding || holding.shares_owned < effectiveShares)}
              className="mt-6 w-full rounded-2xl bg-primary text-primary-foreground py-4 font-semibold gold-glow disabled:opacity-50 active:scale-[0.98]">
              {busy ? "Routing order…" : `Confirm ${drawer}`}
            </button>
          </div>
        </div>
      )}

      {/* Advanced order drawer */}
      {advanced && (
        <div
          className="fixed inset-0 z-50 flex items-end"
          style={{ paddingTop: "env(safe-area-inset-top)" }}
          onClick={() => setAdvanced(null)}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full mx-auto max-w-2xl bg-card rounded-t-3xl p-6 border-t border-border animate-in slide-in-from-bottom overflow-y-auto"
            style={{
              paddingBottom: "max(2rem, env(safe-area-inset-bottom))",
              maxHeight: "calc(100dvh - env(safe-area-inset-top))",
            }}
          >
            <div className="size-10 h-1 mx-auto rounded-full bg-border mb-6" />
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">{advanced.replace("_", " ")} order</div>
                <div className="mt-1 text-2xl font-bold">{player.name}</div>
              </div>
              <button onClick={() => setEdu(ORDER_INFO[advanced])} className="rounded-full glass p-2">
                <Info className="size-4" />
              </button>
            </div>

            <label className="block mt-6 text-xs uppercase tracking-wider text-muted-foreground">Trigger price</label>
            <input type="number" step="0.01" value={orderTrigger} onChange={(e) => setOrderTrigger(e.target.value)}
              className="w-full mt-1 rounded-xl bg-surface border border-border px-4 py-3 text-lg font-bold num focus:outline-none focus:ring-2 focus:ring-primary" />

            {NEEDS_LIMIT[advanced] && (
              <>
                <label className="block mt-4 text-xs uppercase tracking-wider text-muted-foreground">Limit price (won't fill worse than this)</label>
                <input type="number" step="0.01" value={orderLimit} onChange={(e) => setOrderLimit(e.target.value)}
                  className="w-full mt-1 rounded-xl bg-surface border border-border px-4 py-3 text-lg font-bold num focus:outline-none focus:ring-2 focus:ring-primary" />
              </>
            )}

            <label className="block mt-4 text-xs uppercase tracking-wider text-muted-foreground">Shares</label>
            <div className="mt-1 flex items-center justify-center gap-4 overflow-x-hidden">
              <button onClick={() => setOrderShares(Math.max(1, orderShares - 1))} className="size-10 shrink-0 rounded-xl glass font-bold">−</button>
              <input type="number" min={1} value={orderShares} onChange={(e) => setOrderShares(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-24 shrink-0 text-center text-xl font-bold bg-transparent num focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none" />
              <button onClick={() => setOrderShares(orderShares + 1)} className="size-10 shrink-0 rounded-xl glass font-bold">+</button>
            </div>

            <label className="block mt-4 text-xs uppercase tracking-wider text-muted-foreground">Time in force</label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button onClick={() => setTif("GTC")}
                className={`rounded-xl py-2.5 text-sm font-semibold ${tif === "GTC" ? "bg-primary text-primary-foreground" : "glass"}`}>
                GTC (open until cancelled)
              </button>
              <button onClick={() => setTif("DAY")}
                className={`rounded-xl py-2.5 text-sm font-semibold ${tif === "DAY" ? "bg-primary text-primary-foreground" : "glass"}`}>
                DAY (expires in 24h)
              </button>
            </div>

            {advanced === "SHORT" && (
              <div className="mt-3 text-[11px] text-muted-foreground">
                Collateral locked: {formatCurrency((parseFloat(orderTrigger) || 0) * orderShares * 1.5)} (150% margin)
              </div>
            )}

            <button onClick={placeOrder}
              className="mt-6 w-full rounded-2xl bg-primary text-primary-foreground py-4 font-semibold gold-glow active:scale-[0.98]">
              Place {advanced.replace("_", " ").toLowerCase()} order
            </button>
            <p className="text-[11px] text-muted-foreground mt-3 text-center">
              Orders persist in your account and trigger when the price hits your level.
            </p>

          </div>
        </div>
      )}

      {/* Educational dialog */}
      <Dialog open={!!edu} onOpenChange={(o) => !o && setEdu(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <Info className="size-5 text-primary" /> {edu?.title}
            </DialogTitle>
            <DialogDescription className="text-base leading-relaxed pt-2 text-foreground/80">
              {edu?.body}
            </DialogDescription>
          </DialogHeader>
          <button onClick={() => setEdu(null)} className="mt-2 w-full rounded-xl bg-primary text-primary-foreground py-3 font-semibold flex items-center justify-center gap-2">
            <X className="size-4" /> Got it
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EduStat({ label, value, onInfo }: { label: string; value: string; onInfo: (g: { title: string; body: string }) => void }) {
  const g = GLOSSARY[label];
  return (
    <div className="glass rounded-2xl p-3 relative">
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
        {g && (
          <button onClick={() => onInfo(g)} className="text-muted-foreground hover:text-primary" aria-label={`Learn about ${label}`}>
            <Info className="size-3.5" />
          </button>
        )}
      </div>
      <div className="mt-0.5 font-semibold num">{value}</div>
    </div>
  );
}

function AdvancedTile({ icon, label, onClick, onInfo }: { icon: React.ReactNode; label: string; onClick: () => void; onInfo: () => void }) {
  return (
    <div className="glass rounded-2xl p-3 relative">
      <button onClick={onInfo} className="absolute top-2 right-2 text-muted-foreground hover:text-primary" aria-label={`About ${label}`}>
        <Info className="size-3.5" />
      </button>
      <button onClick={onClick} className="w-full text-left flex flex-col items-start gap-2 pt-1">
        <div className="size-8 rounded-xl bg-primary/15 text-primary flex items-center justify-center">{icon}</div>
        <div className="text-sm font-semibold">{label}</div>
      </button>
    </div>
  );
}
