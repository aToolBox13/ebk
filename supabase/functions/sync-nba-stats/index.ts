// Nightly (pg_cron, 06:10 UTC, before daily-price-update).
// 1. Pulls finished NBA games from ESPN (last few days, regular season + playoffs).
// 2. Stores each player's Game Score per game in player_game_logs.
// 3. Moves each player's performance rating toward that game's Game Score.
//    The rating is the ONLY thing that changes a player's long-run price.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

const ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";

const INCLUDE_PRESEASON = false;   // ESPN season type 1 = preseason
const LOOKBACK_DAYS = 3;           // re-check recent days so late games are never missed
const MIN_MINUTES_FOR_RATING = 10; // garbage-time cameos don't move the rating
const ALPHA = 0.10;                // each game moves the rating 10% of the way to that game
const GAME_CAP = 0.10;             // max price move from a single game (+/-10%)
const CURVE = 1.5;                 // price ~ (rating + RATING_OFFSET)^1.5
const RATING_OFFSET = 10;          // softens swings for low-rated bench players
const MIN_RATING = 1;
const DEFAULT_RATING = 8;          // for players with no pricing row yet

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const num = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

function pair(v: unknown): [number, number] {
  const [made, att] = String(v ?? "0-0").split("-");
  return [num(made), num(att)];
}

// Hollinger Game Score.
function gameScore(s: {
  pts: number; fgm: number; fga: number; ftm: number; fta: number;
  oreb: number; dreb: number; stl: number; ast: number; blk: number; pf: number; tov: number;
}) {
  return (
    s.pts + 0.4 * s.fgm - 0.7 * s.fga - 0.4 * (s.fta - s.ftm) +
    0.7 * s.oreb + 0.3 * s.dreb + s.stl + 0.7 * s.ast + 0.7 * s.blk - 0.4 * s.pf - s.tov
  );
}

async function getJson(url: string, tries = 3): Promise<any | null> {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch (_e) { /* retry */ }
    await new Promise((res) => setTimeout(res, 400 * (i + 1)));
  }
  return null;
}

async function mapPool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

function parseBox(summary: any): { athleteId: string; minutes: number; gs: number }[] {
  const out: { athleteId: string; minutes: number; gs: number }[] = [];
  for (const team of summary?.boxscore?.players ?? []) {
    for (const block of team.statistics ?? []) {
      const keys: string[] = block.keys ?? [];
      const labels: string[] = block.labels ?? [];
      const idx = (key: string, label: string) => {
        let i = keys.indexOf(key);
        if (i < 0) i = labels.indexOf(label);
        return i;
      };
      const I = {
        min: idx("minutes", "MIN"),
        pts: idx("points", "PTS"),
        fg: idx("fieldGoalsMade-fieldGoalsAttempted", "FG"),
        ft: idx("freeThrowsMade-freeThrowsAttempted", "FT"),
        oreb: idx("offensiveRebounds", "OREB"),
        dreb: idx("defensiveRebounds", "DREB"),
        ast: idx("assists", "AST"),
        stl: idx("steals", "STL"),
        blk: idx("blocks", "BLK"),
        tov: idx("turnovers", "TO"),
        pf: idx("fouls", "PF"),
      };
      if (Object.values(I).some((i) => i < 0)) continue;

      for (const a of block.athletes ?? []) {
        if (a.didNotPlay || !a.stats || a.stats.length === 0) continue;
        const st = a.stats;
        const minutes = num(st[I.min]);
        if (minutes <= 0) continue;
        const [fgm, fga] = pair(st[I.fg]);
        const [ftm, fta] = pair(st[I.ft]);
        const gs = gameScore({
          pts: num(st[I.pts]), fgm, fga, ftm, fta,
          oreb: num(st[I.oreb]), dreb: num(st[I.dreb]),
          stl: num(st[I.stl]), ast: num(st[I.ast]), blk: num(st[I.blk]),
          pf: num(st[I.pf]), tov: num(st[I.tov]),
        });
        out.push({ athleteId: String(a.athlete?.id), minutes, gs });
      }
    }
  }
  return out;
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

  const { data: players, error: pErr } = await supabase
    .from("players").select("id, external_id, price").not("external_id", "is", null);
  if (pErr || !players) return json({ ok: false, error: pErr?.message ?? "no players" }, 500);

  const byExternal = new Map<string, any>();
  for (const p of players) byExternal.set(String(p.external_id), p);

  // ---- 1. Find finished games in the last few days -------------------------
  const dates: string[] = [];
  for (let i = 0; i < LOOKBACK_DAYS; i++) {
    const d = new Date(Date.now() - 8 * 3600e3 - i * 86400e3);
    dates.push(d.toISOString().slice(0, 10).replaceAll("-", ""));
  }
  const boards = await mapPool(dates, 3, (d) => getJson(`${ESPN}/scoreboard?dates=${d}`));

  const events = new Map<string, { id: string; playedAt: string }>();
  for (const b of boards) {
    for (const e of b?.events ?? []) {
      if (!e?.status?.type?.completed) continue;
      if (Number(e?.season?.type) === 1 && !INCLUDE_PRESEASON) continue;
      events.set(String(e.id), { id: String(e.id), playedAt: new Date(e.date).toISOString() });
    }
  }

  // ---- 2. Store Game Score for every player who played (idempotent) --------
  const summaries = await mapPool([...events.values()], 4, async (ev) => ({
    ev, summary: await getJson(`${ESPN}/summary?event=${ev.id}`),
  }));

  const logRows: any[] = [];
  let unmatched = 0;
  for (const { ev, summary } of summaries) {
    if (!summary) continue;
    for (const line of parseBox(summary)) {
      const p = byExternal.get(`espn_${line.athleteId}`);
      if (!p) { unmatched++; continue; }
      logRows.push({
        player_id: p.id,
        espn_game_id: ev.id,
        played_at: ev.playedAt,
        minutes: line.minutes,
        game_score: Math.round(line.gs * 100) / 100,
      });
    }
  }
  for (let i = 0; i < logRows.length; i += 500) {
    const { error } = await supabase
      .from("player_game_logs")
      .upsert(logRows.slice(i, i + 500), { onConflict: "player_id,espn_game_id", ignoreDuplicates: true });
    if (error) return json({ ok: false, step: "insert_logs", error: error.message }, 500);
  }

  // ---- 3. Update ratings from every game not yet counted -------------------
  const { data: unratedRaw, error: uErr } = await supabase
    .from("player_game_logs")
    .select("player_id, espn_game_id, played_at, minutes, game_score")
    .eq("rated", false)
    .order("played_at", { ascending: true })
    .limit(1000);
  if (uErr) return json({ ok: false, step: "read_unrated", error: uErr.message }, 500);

  let unrated = unratedRaw ?? [];
  if (unrated.length === 1000) {
    // Don't split a game across runs.
    const lastGame = unrated[unrated.length - 1].espn_game_id;
    unrated = unrated.filter((r) => r.espn_game_id !== lastGame);
  }

  const { data: pricingRows } = await supabase.from("player_pricing").select("*");
  const pricing = new Map<string, any>();
  for (const r of pricingRows ?? []) pricing.set(r.player_id, { ...r });

  const priceById = new Map<string, number>();
  for (const p of players) priceById.set(p.id, Number(p.price));

  const changed = new Set<string>();
  let ratedGames = 0;

  for (const log of unrated) {
    let pr = pricing.get(log.player_id);
    if (!pr) {
      const price = priceById.get(log.player_id) ?? 10;
      pr = {
        player_id: log.player_id, rating: DEFAULT_RATING, anchor_rating: DEFAULT_RATING,
        anchor_price: price, offset_pct: 0, games_counted: 0, last_game_at: null,
      };
      pricing.set(log.player_id, pr);
    }
    if (Number(log.minutes) < MIN_MINUTES_FOR_RATING) continue;

    const rating = Math.max(MIN_RATING, Number(pr.rating));
    const effOld = rating + RATING_OFFSET;
    let effNew = Math.max(MIN_RATING, rating + ALPHA * (Number(log.game_score) - rating)) + RATING_OFFSET;
    let pricePct = Math.pow(effNew / effOld, CURVE) - 1;
    if (pricePct > GAME_CAP || pricePct < -GAME_CAP) {
      pricePct = Math.max(-GAME_CAP, Math.min(GAME_CAP, pricePct));
      effNew = effOld * Math.pow(1 + pricePct, 1 / CURVE);
    }
    pr.rating = Math.max(MIN_RATING, effNew - RATING_OFFSET);
    pr.games_counted = Number(pr.games_counted) + 1;
    pr.last_game_at = log.played_at;
    pr.updated_at = new Date().toISOString();
    changed.add(log.player_id);
    ratedGames++;
  }

  const toSave = [...changed].map((id) => pricing.get(id));
  for (let i = 0; i < toSave.length; i += 500) {
    const { error } = await supabase
      .from("player_pricing").upsert(toSave.slice(i, i + 500), { onConflict: "player_id" });
    if (error) return json({ ok: false, step: "save_ratings", error: error.message }, 500);
  }

  const gameIds = [...new Set(unrated.map((r) => r.espn_game_id))];
  for (let i = 0; i < gameIds.length; i += 100) {
    await supabase.from("player_game_logs").update({ rated: true })
      .eq("rated", false).in("espn_game_id", gameIds.slice(i, i + 100));
  }

  const result = {
    ok: true,
    games_found: events.size,
    new_stat_lines: logRows.length,
    unmatched_players: unmatched,
    games_rated: ratedGames,
    players_changed: changed.size,
  };
  console.log(JSON.stringify(result));
  return json(result);
});
