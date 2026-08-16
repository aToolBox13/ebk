// Chained daily pipeline. Triggered by pg_cron (see migration).
// Sequence: scrape-shocks → sync-nba-stats → heat-check → daily-price-update.
// Auth: `x-cron-secret` header must equal the `cron_shared_secret` vault value
// (same secret snapshot-prices / daily-price-update accept).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function callFn(name: string, secret: string) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SERVICE_ROLE}`,
      "x-cron-secret": secret,
    },
    body: "{}",
  });
  const text = await res.text();
  return { fn: name, status: res.status, body: text.slice(0, 500) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE);

  const provided = req.headers.get("x-cron-secret") ?? "";
  const { data: expected } = await supabase.rpc("get_cron_secret");
  if (!expected || provided !== expected) {
    return new Response("Forbidden", { status: 403, headers: CORS });
  }

  const sequence = ["scrape-shocks", "sync-nba-stats", "heat-check", "daily-price-update"];
  const results: Array<{ fn: string; status: number; body: string }> = [];
  for (const fn of sequence) {
    try {
      const r = await callFn(fn, expected as string);
      results.push(r);
      if (r.status < 200 || r.status >= 300) break;
    } catch (e) {
      results.push({ fn, status: 500, body: String(e) });
      break;
    }
  }

  const ok = results.every((r) => r.status >= 200 && r.status < 300);
  return new Response(
    JSON.stringify({ ok, results, ran_at: new Date().toISOString() }),
    { status: ok ? 200 : 500, headers: { ...CORS, "Content-Type": "application/json" } },
  );
});
