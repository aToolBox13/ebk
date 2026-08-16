// Scans yesterday's NBA box scores from balldontlie and flags players who hit
// heat-check thresholds. Inserts rows into public.heat_check_events with a
// 24-hour active_until window. Called from the daily pipeline.

// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Yesterday's date (UTC works fine — balldontlie games are keyed by game day)
    const y = new Date();
    y.setUTCDate(y.getUTCDate() - 1);
    const dateStr = y.toISOString().slice(0, 10);

    // balldontlie stats endpoint — public, no key needed
    let cursor: number | null = null;
    const hits: Array<{
      firstName: string;
      lastName: string;
      reason: string;
      stats: any;
    }> = [];

    for (let page = 0; page < 6; page++) {
      const url = new URL("https://www.balldontlie.io/api/v1/stats");
      url.searchParams.set("dates[]", dateStr);
      url.searchParams.set("per_page", "100");
      if (cursor) url.searchParams.set("cursor", String(cursor));
      const r = await fetch(url.toString());
      if (!r.ok) break;
      const j: any = await r.json();
      for (const s of j.data ?? []) {
        const pts = s.pts ?? 0;
        const reb = s.reb ?? 0;
        const ast = s.ast ?? 0;
        const three = s.fg3m ?? 0;
        const isTripDub =
          [pts, reb, ast, s.stl ?? 0, s.blk ?? 0].filter((v: number) => v >= 10).length >= 3;

        let reason: string | null = null;
        if (pts >= 40) reason = `${pts} PTS`;
        else if (three >= 8) reason = `${three} 3PM`;
        else if (reb >= 20) reason = `${reb} REB`;
        else if (ast >= 15) reason = `${ast} AST`;
        else if (isTripDub) reason = `Triple-double`;

        if (reason && s.player) {
          hits.push({
            firstName: s.player.first_name,
            lastName: s.player.last_name,
            reason,
            stats: { pts, reb, ast, three, stl: s.stl, blk: s.blk },
          });
        }
      }
      cursor = j.meta?.next_cursor ?? null;
      if (!cursor) break;
    }

    // Match names to our players table
    const activeUntil = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    let inserted = 0;

    for (const h of hits) {
      const fullName = `${h.firstName} ${h.lastName}`.trim();
      const { data: player } = await supabase
        .from("players")
        .select("id")
        .ilike("name", fullName)
        .maybeSingle();
      if (!player) continue;
      const { error } = await supabase.from("heat_check_events").insert({
        player_id: player.id,
        reason: h.reason,
        stat_line: h.stats,
        active_until: activeUntil,
      });
      if (!error) inserted++;
    }

    return new Response(
      JSON.stringify({ ok: true, scanned: hits.length, inserted, date: dateStr }),
      { headers: { ...CORS, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ ok: false, error: String((e as Error).message ?? e) }),
      { status: 500, headers: { ...CORS, "Content-Type": "application/json" } },
    );
  }
});
