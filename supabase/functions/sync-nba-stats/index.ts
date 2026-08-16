// Syncs per-season stats from balldontlie.io (free, no API key required for basic tier).
// Populates public.player_stats with the latest season's averages so the pricing
// engine has a real fair_value fundamentals input.
// Intended to be triggered ~weekly (or on-demand) — NOT part of the daily loop.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const BDL = "https://api.balldontlie.io/v1";
const SEASON = 2025; // 2025-26 season

function normalize(name: string) {
  return name.toLowerCase().replace(/[^a-z]/g, "");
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

  const apiKey = Deno.env.get("BALLDONTLIE_API_KEY") || "";
  const headers: Record<string, string> = apiKey ? { Authorization: apiKey } : {};

  const { data: players } = await supabase.from("players").select("id, name");
  if (!players) return new Response(JSON.stringify({ ok: false }), { status: 500 });

  const byName = new Map<string, string>();
  for (const p of players) byName.set(normalize(p.name), p.id);

  // Pull season averages page by page. Balldontlie requires player_ids; we first
  // resolve each of our players to a balldontlie player_id.
  const rows: any[] = [];
  let inserted = 0;

  for (const p of players) {
    try {
      const parts = p.name.trim().split(/\s+/);
      const first = parts[0];
      const last = parts.slice(1).join(" ") || parts[0];
      const searchRes = await fetch(
        `${BDL}/players?search=${encodeURIComponent(last)}&per_page=25`,
        { headers },
      );
      if (!searchRes.ok) continue;
      const search = await searchRes.json();
      const match = (search.data ?? []).find(
        (x: any) => normalize(`${x.first_name} ${x.last_name}`) === normalize(p.name),
      );
      if (!match) continue;

      const avgRes = await fetch(
        `${BDL}/season_averages?season=${SEASON}&player_ids[]=${match.id}`,
        { headers },
      );
      if (!avgRes.ok) continue;
      const avg = await avgRes.json();
      const s = (avg.data ?? [])[0];
      if (!s) continue;

      rows.push({
        player_id: p.id,
        season: String(SEASON),
        games_played: s.games_played ?? 0,
        minutes_per_game: parseFloat(String(s.min || "0").split(":")[0]) || 0,
        points_per_game: s.pts ?? 0,
        rebounds_per_game: s.reb ?? 0,
        assists_per_game: s.ast ?? 0,
        steals_per_game: s.stl ?? 0,
        blocks_per_game: s.blk ?? 0,
        turnovers_per_game: s.turnover ?? 0,
        true_shooting_pct:
          s.pts && s.fga
            ? s.pts / (2 * (s.fga + 0.44 * (s.fta ?? 0)))
            : 0,
        usage_rate: 0,
        win_shares: 0,
        bpm: 0,
        role_multiplier: (s.min && parseFloat(String(s.min).split(":")[0]) >= 28) ? 1.0 : 0.85,
        team_context_multiplier: 1.0,
      });
      // fair_value computed on write
      inserted++;
    } catch (_e) { /* skip */ }
  }

  // Compute fair value in-line so it's stored (same formula as pricing engine)
  const withFair = rows.map((s) => {
    const composite =
      (s.points_per_game || 0) * 2.0 +
      (s.rebounds_per_game || 0) * 1.2 +
      (s.assists_per_game || 0) * 1.5 +
      (s.steals_per_game || 0) * 2.0 +
      (s.blocks_per_game || 0) * 2.0 -
      (s.turnovers_per_game || 0) * 1.0 +
      (s.true_shooting_pct || 0) * 40 +
      (s.win_shares || 0) * 3.0 +
      (s.bpm || 0) * 4.0;
    return { ...s, fair_value: Math.max(1, composite * s.role_multiplier * s.team_context_multiplier) };
  });

  for (let i = 0; i < withFair.length; i += 200) {
    await supabase.from("player_stats").upsert(withFair.slice(i, i + 200), { onConflict: "player_id,season" });
  }

  return new Response(JSON.stringify({ ok: true, synced: inserted }), {
    headers: { ...CORS, "Content-Type": "application/json" },
  });
});
