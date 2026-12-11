// Nightly (pg_cron, 06:20 UTC, after sync-nba-stats).
//
//   fair_price = anchor_price * ((rating+10) / (anchor_rating+10))^1.5   <- only game play moves this
//   price      = fair_price * (1 + offset)                       <- temporary, fades every day
//
// offset(today) = offset(yesterday) * DECAY + noise + trading sentiment + new news shocks
// Because the offset fades and is capped, random noise can never add up into a rank change.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const CURVE = 1.5;
const RATING_OFFSET = 10;      // must match sync-nba-stats
const DEFAULT_RATING = 8;
const DECAY = 0.85;            // 15% of the offset fades each night
const NOISE_GAME_DAY = 0.004;  // +/-0.4% wiggle after a game
const NOISE_IDLE = 0.0015;     // +/-0.15% wiggle on off days
const SENTIMENT_W = 0.02;      // max +/-2% per night from net buying or selling
const OFFSET_CAP = 0.25;       // price never strays more than 25% from fair value
const GAME_RECENT_MS = 36 * 3600 * 1000;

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

  const [{ data: players }, { data: pricingRows }, { data: shocks }, { data: trades }] = await Promise.all([
    supabase.from("players").select("id, price, high_52w, low_52w").eq("is_active", true),
    supabase.from("player_pricing").select("*"),
    supabase.from("market_shocks").select("*").eq("applied", false),
    supabase
      .from("transaction_history")
      .select("player_id, type, shares")
      .gte("created_at", new Date(Date.now() - 24 * 3600 * 1000).toISOString()),
  ]);
  if (!players) return new Response(JSON.stringify({ ok: false }), { status: 500, headers: CORS });

  const pricing = new Map<string, any>();
  for (const r of pricingRows ?? []) pricing.set(r.player_id, r);

  const sentimentByPlayer = new Map<string, number>();
  for (const t of trades ?? []) {
    const signed = t.type === "BUY" ? Number(t.shares) : -Number(t.shares);
    sentimentByPlayer.set(t.player_id, (sentimentByPlayer.get(t.player_id) || 0) + signed);
  }

  const shockByPlayer = new Map<string, { total: number; ids: string[] }>();
  for (const sh of shocks ?? []) {
    const cur = shockByPlayer.get(sh.player_id) ?? { total: 0, ids: [] };
    cur.total += Number(sh.magnitude);
    cur.ids.push(sh.id);
    shockByPlayer.set(sh.player_id, cur);
  }

  const now = Date.now();
  const updates: any[] = [];
  const pricingToSave: any[] = [];
  const shocksToMark: string[] = [];

  for (const p of players) {
    const price = Number(p.price);

    // Players with no pricing row yet start neutral at their current price.
    let pr = pricing.get(p.id);
    if (!pr) {
      pr = {
        player_id: p.id, rating: DEFAULT_RATING, anchor_rating: DEFAULT_RATING,
        anchor_price: price, offset_pct: 0, games_counted: 0, last_game_at: null,
      };
    }

    const fair = Number(pr.anchor_price) * Math.pow((Number(pr.rating) + RATING_OFFSET) / (Number(pr.anchor_rating) + RATING_OFFSET), CURVE);

    const playedRecently = pr.last_game_at && now - new Date(pr.last_game_at).getTime() < GAME_RECENT_MS;
    const noiseSize = playedRecently ? NOISE_GAME_DAY : NOISE_IDLE;
    const noise = (Math.random() - 0.5) * 2 * noiseSize;

    const net = sentimentByPlayer.get(p.id) || 0;
    const sentiment = Math.tanh(net / 200) * SENTIMENT_W;

    const shock = shockByPlayer.get(p.id);
    if (shock) shocksToMark.push(...shock.ids);

    let offset = Number(pr.offset_pct) * DECAY + noise + sentiment + (shock?.total ?? 0);
    offset = Math.max(-OFFSET_CAP, Math.min(OFFSET_CAP, offset));

    const newPrice = Math.max(1, Math.round(fair * (1 + offset) * 100) / 100);

    pricingToSave.push({
      player_id: p.id,
      rating: pr.rating,
      anchor_rating: pr.anchor_rating,
      anchor_price: pr.anchor_price,
      offset_pct: offset,
      games_counted: pr.games_counted ?? 0,
      last_game_at: pr.last_game_at ?? null,
      updated_at: new Date().toISOString(),
    });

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

  for (let i = 0; i < pricingToSave.length; i += 500) {
    await supabase.from("player_pricing").upsert(pricingToSave.slice(i, i + 500), { onConflict: "player_id" });
  }

  // Per-row UPDATE (upsert would fail on NOT NULL columns like `name`).
  for (let i = 0; i < updates.length; i += 100) {
    await Promise.all(
      updates.slice(i, i + 100).map(async (u) => {
        const { id, ...fields } = u;
        await supabase.from("players").update(fields).eq("id", id);
      }),
    );
  }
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
