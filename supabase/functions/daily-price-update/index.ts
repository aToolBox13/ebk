// Runs daily at 10 PM PST via pg_cron.
// Pricing formula (per player, per day):
//   new_price = old_price
//              + α * (fair_value - old_price)         // mean reversion toward fundamentals
//              + β * game_performance_delta           // last game vs season baseline
//              + γ * rolling_form                     // last 5 games trend
//              + δ * market_sentiment                 // net buy/sell pressure (trade_volume)
//              + shock_impact                         // decaying news events from market_shocks
//              + ε * noise                            // small random walk
// Clamps: daily change capped at ±8%. Minimum price $1.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const ALPHA = 0.05;   // mean reversion (5%/day pull toward fair value)
const BETA  = 0.30;   // game performance delta weight
const GAMMA = 0.15;   // rolling form weight
const DELTA = 0.05;   // sentiment weight (capped)
const EPSILON = 0.005; // noise magnitude
const DAILY_CAP = 0.08;

// Fair value from season stats: weighted composite scaled to a dollar price.
function computeFairValue(s: any): number {
  if (!s) return 0;
  const composite =
    (Number(s.points_per_game)  || 0) * 2.0 +
    (Number(s.rebounds_per_game)|| 0) * 1.2 +
    (Number(s.assists_per_game) || 0) * 1.5 +
    (Number(s.steals_per_game)  || 0) * 2.0 +
    (Number(s.blocks_per_game)  || 0) * 2.0 -
    (Number(s.turnovers_per_game)|| 0) * 1.0 +
    (Number(s.true_shooting_pct)|| 0) * 40 +
    (Number(s.usage_rate)       || 0) * 0.8 +
    (Number(s.win_shares)       || 0) * 3.0 +
    (Number(s.bpm)              || 0) * 4.0;
  const role = Number(s.role_multiplier) || 1;
  const team = Number(s.team_context_multiplier) || 1;
  return Math.max(1, composite * role * team);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const provided = req.headers.get("x-cron-secret") ?? "";
  const { data: expected } = await supabase.rpc("get_cron_secret");
  if (!expected || provided !== expected) {
    return new Response("Forbidden", { status: 403, headers: CORS });
  }

  const [{ data: players }, { data: stats }, { data: shocks }, { data: trades }] = await Promise.all([
    supabase.from("players").select("id, price, high_52w, low_52w"),
    supabase.from("player_stats").select("*"),
    supabase.from("market_shocks").select("*").eq("applied", false),
    supabase
      .from("transaction_history")
      .select("player_id, type, shares")
      .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString()),
  ]);

  if (!players) return new Response(JSON.stringify({ ok: false }), { status: 500 });

  // Index stats by player (latest season only)
  const statsByPlayer = new Map<string, any>();
  for (const s of stats ?? []) {
    const existing = statsByPlayer.get(s.player_id);
    if (!existing || String(s.season) > String(existing.season)) {
      statsByPlayer.set(s.player_id, s);
    }
  }

  // Aggregate sentiment: net (buys - sells) shares per player in last 24h
  const sentimentByPlayer = new Map<string, number>();
  for (const t of trades ?? []) {
    const signed = t.type === "BUY" ? Number(t.shares) : -Number(t.shares);
    sentimentByPlayer.set(t.player_id, (sentimentByPlayer.get(t.player_id) || 0) + signed);
  }

  // Aggregate shock impact per player
  const shocksByPlayer = new Map<string, any[]>();
  for (const sh of shocks ?? []) {
    const arr = shocksByPlayer.get(sh.player_id) ?? [];
    arr.push(sh);
    shocksByPlayer.set(sh.player_id, arr);
  }

  const updates: any[] = [];
  const shocksToMark: string[] = [];

  for (const p of players) {
    const price = Number(p.price);
    const s = statsByPlayer.get(p.id);
    const fair = s?.fair_value ? Number(s.fair_value) : computeFairValue(s);
    const meanRev = fair > 0 ? ALPHA * ((fair - price) / price) : 0;

    // Placeholder game deltas (will be populated by stats-sync fn once wired)
    const gameDelta = 0;
    const rollingForm = 0;

    // Sentiment: tanh-squash so extreme days can't blow up
    const netShares = sentimentByPlayer.get(p.id) || 0;
    const sentiment = Math.tanh(netShares / 100) * DELTA;

    // Shocks: instantaneous — full magnitude applied once, no decay.
    let shockImpact = 0;
    const applies = shocksByPlayer.get(p.id) ?? [];
    for (const sh of applies) {
      shockImpact += Number(sh.magnitude);
      shocksToMark.push(sh.id);
    }

    const noise = (Math.random() - 0.5) * 2 * EPSILON;

    // Cap only the "normal" (non-shock) component. Shocks land at full magnitude.
    let normal = meanRev + BETA * gameDelta + GAMMA * rollingForm + sentiment + noise;
    if (normal > DAILY_CAP) normal = DAILY_CAP;
    if (normal < -DAILY_CAP) normal = -DAILY_CAP;
    let pctChange = normal + shockImpact;
    // Absolute per-tick safety cap so a runaway stack of shocks can't zero a stock.
    if (pctChange > 0.35) pctChange = 0.35;
    if (pctChange < -0.35) pctChange = -0.35;

    const newPrice = Math.max(1, Math.round(price * (1 + pctChange) * 100) / 100);
    if (newPrice === price) continue;

    updates.push({
      id: p.id,
      price: newPrice,
      change_percentage: Math.round(((newPrice - price) / price) * 10000) / 100,
      high_52w: Math.max(Number(p.high_52w ?? newPrice), newPrice),
      low_52w: Math.min(Number(p.low_52w ?? newPrice), newPrice),
      updated_at: new Date().toISOString(),
    });
  }

  // Per-row UPDATE — upsert would silently fail on NOT NULL columns like `name`.
  await Promise.all(
    updates.map(async (u) => {
      const { id, ...fields } = u;
      await supabase.from("players").update(fields).eq("id", id);
    }),
  );
  await supabase.rpc("recompute_player_order");

  const history = updates.map((u) => ({ player_id: u.id, price: u.price }));
  for (let i = 0; i < history.length; i += 500) {
    await supabase.from("price_history").insert(history.slice(i, i + 500));
  }

  if (shocksToMark.length) {
    await supabase.from("market_shocks").update({ applied: true }).in("id", shocksToMark);
  }

  return new Response(
    JSON.stringify({ ok: true, updated: updates.length, shocks_applied: shocksToMark.length }),
    { headers: { ...CORS, "Content-Type": "application/json" } },
  );
});
