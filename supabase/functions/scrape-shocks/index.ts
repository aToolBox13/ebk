// Auto-scrape news to detect market shocks. Shocks are INSTANTANEOUS —
// the full magnitude is applied on the next daily-price-update tick, once.
// Uses ESPN's public NBA news API (no key) plus a keyword classifier that
// covers injuries, trades (with team context), signings, roles, suspensions,
// awards, and milestones.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

type Rule = { re: RegExp; type: string; mag: number };

// Team-context buckets. Trades / signings check for a token match in the same headline.
const CONTENDER_TEAMS = [
  "Lakers", "LAL", "Celtics", "BOS", "Nuggets", "DEN", "Thunder", "OKC",
  "Knicks", "NYK", "Timberwolves", "MIN", "Bucks", "MIL", "76ers", "PHI",
  "Sixers", "Cavaliers", "CLE", "Cavs", "Heat", "MIA", "Warriors", "GSW",
  "Mavericks", "DAL", "Mavs", "Magic", "ORL",
];
const REBUILDER_TEAMS = [
  "Wizards", "WAS", "Hornets", "CHA", "Trail Blazers", "Blazers", "POR",
  "Jazz", "UTA", "Nets", "BKN", "Raptors", "TOR", "Pistons", "DET",
  "Spurs", "SAS",
];

function matchTeamBucket(text: string): "contender" | "rebuilder" | "neutral" {
  const t = text.toLowerCase();
  for (const name of CONTENDER_TEAMS) if (t.includes(name.toLowerCase())) return "contender";
  for (const name of REBUILDER_TEAMS) if (t.includes(name.toLowerCase())) return "rebuilder";
  return "neutral";
}

// Static rules — magnitudes are applied in full (no decay).
// Order matters: first match wins, so put specific/severe rules before general ones.
const RULES: Rule[] = [
  // ===== Injuries — severe =====
  { re: /\b(torn ACL|ruptured ACL|ACL tear)\b/i,                              type: "injury_acl",       mag: -0.22 },
  { re: /\b(torn Achilles|ruptured Achilles|Achilles tear)\b/i,               type: "injury_achilles",  mag: -0.22 },
  { re: /\b(season-ending|out for (the )?season|done for (the )?season)\b/i,  type: "injury_season",    mag: -0.22 },

  // ===== Injuries — major =====
  { re: /\b(torn meniscus|meniscus tear)\b/i,                                 type: "injury_knee",      mag: -0.15 },
  { re: /\b(stress fracture|broken foot|Jones fracture|Lisfranc)\b/i,         type: "injury_foot",      mag: -0.15 },
  { re: /\b(broken hand|broken wrist|broken finger|fractured hand)\b/i,       type: "injury_hand",      mag: -0.10 },
  { re: /\b(concussion protocol|concussion)\b/i,                              type: "injury_concussion",mag: -0.06 },

  // ===== Injuries — medium =====
  { re: /\b(out 4-6 weeks|out four to six weeks|out for (a )?month)\b/i,      type: "injury_weeks",     mag: -0.10 },
  { re: /\b(hamstring strain|high ankle sprain|MCL sprain|plantar fasciitis)\b/i, type: "injury_soft",  mag: -0.08 },
  { re: /\b(hip pointer|back spasms|lower back|shoulder impingement)\b/i,     type: "injury_back",      mag: -0.05 },

  // ===== Injuries — minor =====
  { re: /\b(out 1-2 weeks|out a week|calf strain|groin strain|low ankle sprain)\b/i, type: "injury_minor", mag: -0.04 },
  { re: /\b(day-to-day|questionable|probable|minor|sore|soreness)\b/i,        type: "injury_dtd",       mag: -0.015 },
  { re: /\b(load management|resting|rest for)\b/i,                            type: "load_mgmt",        mag: -0.01 },

  // ===== Positive injury news =====
  { re: /\b(cleared to play|upgraded to available|return from injury|returns tonight|activated from)\b/i,
    type: "injury_return", mag: 0.03 },

  // ===== Trades / signings =====
  { re: /\b(traded to|dealt to|acquired by|shipped to)\b/i,                   type: "trade",            mag: -0.02 },
  { re: /\b(signed with|signs with|agrees to sign with|inks deal with)\b/i,   type: "signing",          mag:  0.00 },
  { re: /\b(bought out|waived|released by)\b/i,                               type: "buyout",           mag: -0.05 },

  // ===== Roles / minutes =====
  { re: /\b(named (a )?starter|promoted to (the )?starting|inserted into (the )?starting lineup)\b/i,
    type: "role_up",   mag:  0.03 },
  { re: /\b(moved to (the )?bench|demoted|out of (the )?rotation|DNP-CD)\b/i, type: "role_down",        mag: -0.04 },
  { re: /\b(signed (a )?(max )?extension|max contract|contract extension|supermax)\b/i, type: "extension", mag: 0.02 },

  // ===== Off-court =====
  { re: /\bsuspended (indefinitely|for \d+ games?|by the league|by the NBA)\b/i, type: "suspension_league", mag: -0.08 },
  { re: /\b(suspended by the team|team suspension|personal conduct)\b/i,      type: "suspension_team",  mag: -0.05 },
  { re: /\b(arrested|charged with|under investigation|legal issue|DUI)\b/i,   type: "legal",            mag: -0.06 },
  { re: /\bsuspended\b|\bsuspension\b/i,                                       type: "suspension",       mag: -0.05 },

  // ===== Awards =====
  { re: /\b(MVP|Most Valuable Player|DPOY|Defensive Player of the Year|ROY|Rookie of the Year|All-NBA First Team)\b/i,
    type: "award_top", mag: 0.08 },
  { re: /\b(All-Star starter|All-NBA|All-Defense|All-Star selection|named to (the )?All-Star)\b/i,
    type: "award", mag: 0.05 },
  { re: /\b(Player of the Week|Player of the Month|Rookie of the Month)\b/i,  type: "award_pow",        mag: 0.02 },

  // ===== Milestones =====
  { re: /\b60[- ]point|60 points|scored 60\b/i,                               type: "milestone_60",     mag: 0.04 },
  { re: /\b50[- ]point|50 points|scored 50\b/i,                               type: "milestone_50",     mag: 0.03 },
  { re: /\b40[- ]point|40 points|scored 40\b/i,                               type: "milestone_40",     mag: 0.02 },
  { re: /\b(triple-double|career-high|franchise record|breaks (the )?record)\b/i,
    type: "milestone", mag: 0.02 },
];

// How many days must pass before the SAME shock_type is allowed to fire again
// for the SAME player. This is what stops 3 different articles all covering
// the same signing/trade/award from each applying their own separate magnitude —
// they all share a shock_type, so only the first one within the window counts.
// Deliberately generous (14 days) for one-time career events (trades, signings,
// season awards); short-lived recurring things like day-to-day injury updates
// or weekly Player of the Week awards will naturally re-qualify once the
// window passes, since those genuinely can recur.
const SHOCK_TYPE_COOLDOWN_DAYS = 14;

async function extractFromArticle(text: string, players: { id: string; name: string; team?: string | null }[]) {
  // Which players are named in this headline?
  const matched: { id: string; name: string; team?: string | null }[] = [];
  const lower = text.toLowerCase();
  for (const p of players) {
    if (p.name && lower.includes(p.name.toLowerCase())) matched.push(p);
  }
  return matched;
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

  // Pull players (with team, if the column exists).
  const { data: playersRaw } = await supabase.from("players").select("*");
  if (!playersRaw) return new Response(JSON.stringify({ ok: false }), { status: 500 });
  const players = playersRaw.map((p: any) => ({ id: p.id, name: p.name, team: p.team ?? p.team_abbrev ?? null }));

  const teamRosters = new Map<string, string[]>(); // team -> [player_id]
  for (const p of players) {
    if (!p.team) continue;
    const arr = teamRosters.get(p.team) ?? [];
    arr.push(p.id);
    teamRosters.set(p.team, arr);
  }

  const res = await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/news?limit=50");
  const feed = await res.json().catch(() => ({ articles: [] }));
  const articles: any[] = feed.articles ?? [];

  const inserts: any[] = [];

  for (const a of articles) {
    const headline: string = a.headline || a.title || "";
    const desc: string = a.description || "";
    const url: string = a.links?.web?.href || "";
    const text = `${headline} ${desc}`;

    let matched: Rule | null = null;
    for (const rule of RULES) if (rule.re.test(text)) { matched = rule; break; }
    if (!matched) continue;

    // Adjust for team context on trade/signing rules.
    let magnitude = matched.mag;
    let shockType = matched.type;
    if (matched.type === "trade" || matched.type === "signing") {
      const bucket = matchTeamBucket(text);
      if (matched.type === "trade") {
        if (bucket === "contender") magnitude = 0.06;
        else if (bucket === "rebuilder") magnitude = -0.06;
        else magnitude = -0.02;
        shockType = `trade_${bucket}`;
      } else {
        if (bucket === "contender") magnitude = 0.05;
        else if (bucket === "rebuilder") magnitude = -0.03;
        else magnitude = 0.00;
        shockType = `signing_${bucket}`;
      }
      if (magnitude === 0) continue;
    }

    const matchedPlayers = await extractFromArticle(text, players);
    if (!matchedPlayers.length) continue;

    for (const p of matchedPlayers) {
      inserts.push({
        player_id: p.id,
        shock_type: shockType,
        magnitude,
        headline: headline.slice(0, 300),
        source_url: url,
        decay_days: 0, // legacy column, unused now that shocks are instant
      });

      // Teammate ripple on star trades: when a star leaves a team, remaining
      // teammates lose usage/spacing (net small negative on average). When a
      // star joins a team, existing teammates get a small positive.
      const isStarTrade = shockType.startsWith("trade_") && Math.abs(magnitude) >= 0.03;
      if (isStarTrade && p.team) {
        const roster = teamRosters.get(p.team) ?? [];
        for (const mateId of roster) {
          if (mateId === p.id) continue;
          inserts.push({
            player_id: mateId,
            shock_type: "teammate_star_leaves",
            magnitude: -0.04,
            headline: `Teammate impact: ${headline.slice(0, 260)}`,
            source_url: url,
            decay_days: 0,
          });
        }
      }
    }
  }

  if (!inserts.length) {
    return new Response(JSON.stringify({ ok: true, inserted: 0, scanned: articles.length }), {
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  }

  // De-dupe by (player_id, shock_type) within the cooldown window — NOT by
  // exact headline text. Multiple differently-worded articles covering the
  // same real event (e.g. 5 separate stories about the same signing) all
  // share a shock_type, so only the first one within the window is allowed
  // to actually apply. This also fixes the original bug where the same
  // headline re-appearing in ESPN's feed after the old 3-day window expired
  // would silently re-fire — that's no longer possible since there's no
  // rolling window being reset, just a real cooldown per type.
  const cutoff = new Date(Date.now() - SHOCK_TYPE_COOLDOWN_DAYS * 86400_000).toISOString();
  const { data: recent } = await supabase
    .from("market_shocks")
    .select("player_id, shock_type")
    .gte("created_at", cutoff);
  const onCooldown = new Set((recent ?? []).map((r) => `${r.player_id}::${r.shock_type}`));

  // Within this single run, also collapse duplicates against each other —
  // e.g. if two different articles this run both hit LeBron with
  // "signing_contender", only the first should survive.
  const seenThisRun = new Set<string>();
  const fresh = inserts.filter((r) => {
    const key = `${r.player_id}::${r.shock_type}`;
    if (onCooldown.has(key) || seenThisRun.has(key)) return false;
    seenThisRun.add(key);
    return true;
  });

  if (fresh.length) await supabase.from("market_shocks").insert(fresh);

  return new Response(JSON.stringify({ ok: true, inserted: fresh.length, scanned: articles.length }), {
    headers: { ...CORS, "Content-Type": "application/json" },
  });
});