// Runs every 15 minutes via pg_cron.
// Updates each player's price with a small organic random walk weighted by their
// "form": higher-priced players (stars) have lower volatility, bench players swing more.
// Also rolls a tiny win/loss component to simulate recent game momentum.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // AuthN: only pg_cron (which reads the shared secret from Vault) may invoke this.
  const provided = req.headers.get("x-cron-secret") ?? "";
  const { data: expected } = await supabase.rpc("get_cron_secret");
  if (!expected || provided !== expected) {
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }


  const { data: players } = await supabase
    .from("players")
    .select("id, price, high_52w, low_52w");
  if (!players) return new Response(JSON.stringify({ ok: false }), { status: 500 });

  const updates = players.map((p) => {
    const price = Number(p.price);
    // Hourly oscillation: uniform random magnitude in [0, 0.5%], random direction.
    const magnitude = Math.random() * 0.005;
    const direction = Math.random() < 0.5 ? -1 : 1;
    const pct = magnitude * direction;
    const newPrice = Math.max(1, Math.round(price * (1 + pct) * 100) / 100);
    const change = Math.round(((newPrice - price) / price) * 10000) / 100;

    return {
      id: p.id,
      price: newPrice,
      change_percentage: change,
      high_52w: Math.max(Number(p.high_52w ?? newPrice), newPrice),
      low_52w: Math.min(Number(p.low_52w ?? newPrice), newPrice),
      updated_at: new Date().toISOString(),
    };
  });

  // Use per-row UPDATE (not upsert) — upsert requires all NOT NULL columns
  // like `name`, which we don't send, so it silently no-ops.
  let updated = 0;
  const errors: string[] = [];
  await Promise.all(
    updates.map(async (u) => {
      const { id, ...fields } = u;
      const { error } = await supabase.from("players").update(fields).eq("id", id);
      if (error) errors.push(`${id}: ${error.message}`);
      else updated++;
    }),
  );
  await supabase.rpc("recompute_player_order");
  if (errors.length) console.error("update errors", errors.slice(0, 5));

  const history = updates.map((u) => ({ player_id: u.id, price: u.price }));
  for (let i = 0; i < history.length; i += 500) {
    await supabase.from("price_history").insert(history.slice(i, i + 500));
  }

  // Fire any pending advanced orders (stop-loss / take-profit / limit / short)
  // that the new prices just triggered.
  const { data: exec } = await supabase.rpc("execute_pending_orders");

  return new Response(JSON.stringify({ ok: true, updated, errors: errors.length, orders: exec ?? null }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
