// Seeds/refreshes the entire NBA roster (~500 players) from ESPN's public API.
// - Pulls every team's active roster + official headshot URL
// - Applies a deterministic scoring algorithm to derive a NATURAL (non-round) price
// - Dedupes by player name so existing portfolio refs are preserved
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ---------- Pricing algorithm ----------
// Star tier overrides for proven talent (2024–25 season production + accolades).
// Everyone else gets a baseline derived from experience + small randomness.
// Final price is then nudged by a deterministic seed so prices are NEVER round.
// Tiers reflect 2025–26 regular season + playoff production and award buzz.
// (SGA repeats as MVP-tier OKC alpha; Wemby explodes; Jokic still elite but #4;
// Giannis down year w/ injuries; Cade & Jalen Williams ascend; Haliburton injured.)
const STAR_TIERS: Record<string, number> = {
  // User-locked top 10 ordering (descending prices)
  "Nikola Jokic": 492,
  "Shai Gilgeous-Alexander": 478,
  "Luka Doncic": 464,
  "Victor Wembanyama": 451,
  "Giannis Antetokounmpo": 438,
  "Jalen Brunson": 422,
  "Anthony Edwards": 408,
  "Cade Cunningham": 392,
  "Kawhi Leonard": 376,
  "Jayson Tatum": 361,
  // Next tier (All-NBA / All-Star)
  "Donovan Mitchell": 322, "Devin Booker": 318, "Chet Holmgren": 314,
  "Tyrese Maxey": 306, "Stephen Curry": 297,

  "LeBron James": 278, "Anthony Davis": 262, "Karl-Anthony Towns": 258,
  "Evan Mobley": 274, "Alperen Sengun": 268, "Paolo Banchero": 263,
  "Kevin Durant": 254, "Jaylen Brown": 246, "Domantas Sabonis": 242,
  "De'Aaron Fox": 238, "LaMelo Ball": 244, "Jaren Jackson Jr.": 236,
  "Pascal Siakam": 232, "Amen Thompson": 251, "Bam Adebayo": 234,
  "Trae Young": 218, "Kyrie Irving": 198, // ACL recovery
  "Joel Embiid": 162, // limited games
  "Ja Morant": 196, "Jimmy Butler": 204, "Zion Williamson": 194,
  "Desmond Bane": 224, "Lauri Markkanen": 198,
  "Paul George": 178, "Damian Lillard": 158, // Achilles recovery
  "Jalen Williams": 358,

  // 2025–26 breakouts & playoff risers
  "OG Anunoby": 268, // Finals MVP finalist
  "Jalen Johnson": 226, "Scottie Barnes": 218, "Tyler Herro": 224,
  "Derrick White": 218, "Norman Powell": 206, "Mikal Bridges": 196,
  "Franz Wagner": 226, "Austin Reaves": 218, "Brandon Miller": 214,
  "Tyrese Haliburton": 124, // missed entire 25-26 (Achilles)
  // High-tier starters
  "Darius Garland": 184, "Jamal Murray": 198, "Kristaps Porzingis": 178,
  "Jarrett Allen": 182, "Isaiah Hartenstein": 186, "Michael Porter Jr.": 174,
  "DeMar DeRozan": 162, "Nikola Vucevic": 146, "Brandon Ingram": 158,
  "CJ McCollum": 142, "Coby White": 168, "Cam Thomas": 172,
  "Klay Thompson": 132, "Devin Vassell": 154, "Walker Kessler": 178,
  "Anfernee Simons": 156, "Jalen Green": 168, "Fred VanVleet": 138,
  "Myles Turner": 174, "Deandre Ayton": 152, "Jrue Holiday": 156,
  "Khris Middleton": 138, "Bradley Beal": 132, "Julius Randle": 168,
  "Josh Hart": 148, "Ivica Zubac": 156, "Jalen Suggs": 142,
  "Aaron Gordon": 162, "James Harden": 174, "Dejounte Murray": 132,
  // Low-tier starters
  "Andrew Wiggins": 134, "Jonathan Kuminga": 128, "Rui Hachimura": 128,
  "D'Angelo Russell": 102, "Christian Braun": 158, "Bobby Portis": 126,
  "Jusuf Nurkic": 88, "Terry Rozier": 94, "Dereck Lively II": 134,
  "P.J. Washington": 138, "Collin Sexton": 114, "Immanuel Quickley": 132,
  "RJ Barrett": 142, "Kyle Kuzma": 124, "Jaden Ivey": 138,
  "Jalen Duren": 148, "Nic Claxton": 128, "Shaedon Sharpe": 152,
  "Scoot Henderson": 122, "Chris Paul": 102, "Mike Conley": 84,
  "Jordan Poole": 96,
};

// Stable hash → small per-player offset so prices look natural ($217.43 not $215)
function seedHash(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

interface EspnAthlete {
  id: string;
  fullName: string;
  position?: { abbreviation?: string };
  headshot?: { href?: string };
  experience?: { years?: number };
  jersey?: string;
}

function computePrice(name: string, exp: number): number {
  const star = STAR_TIERS[name];
  let base: number;
  if (star) {
    base = star;
  } else {
    // Baseline by experience: rookies $35-70, vets $50-110
    const expBoost = Math.min(8, exp) * 4.5;
    base = 38 + expBoost + (seedHash(name) % 35);
  }
  // Natural decimals — deterministic cents from name hash, ±1.5% jitter from random
  const h = seedHash(name);
  const cents = (h % 100) / 100;
  const jitter = 1 + ((Math.random() - 0.5) * 0.03);
  return Math.round((base * jitter + cents) * 100) / 100;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    serviceKey,
  );

  // AuthN: accept EITHER the service-role bearer OR the shared cron secret,
  // so admin refresh can be triggered from ops tooling without leaking SR.
  const auth = req.headers.get("authorization") ?? "";
  const cronSecret = req.headers.get("x-cron-secret") ?? "";
  let authorized = auth === `Bearer ${serviceKey}`;
  if (!authorized && cronSecret) {
    const { data: expected } = await supabase.rpc("get_cron_secret");
    authorized = !!expected && cronSecret === expected;
  }
  if (!authorized) {
    return new Response("Forbidden", { status: 403, headers: corsHeaders });
  }


  try {
    // 1) Fetch all 30 NBA teams
    const teamsRes = await fetch(
      "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams",
    );
    const teamsJson = await teamsRes.json();
    const teams = (teamsJson?.sports?.[0]?.leagues?.[0]?.teams ?? []).map(
      (t: { team: { id: string; displayName: string } }) => t.team,
    );

    // 2) Fetch every team's roster in parallel
    const rosters = await Promise.all(
      teams.map(async (team: { id: string; displayName: string }) => {
        try {
          const r = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${team.id}/roster`,
          );
          const j = await r.json();
          const athletes: EspnAthlete[] = j?.athletes ?? [];
          return athletes.map((a) => ({ a, teamName: team.displayName }));
        } catch {
          return [];
        }
      }),
    );

    const allAthletes = rosters.flat();

    // 3) Build rows
    let rows = allAthletes.map(({ a, teamName }) => {
      const price = computePrice(a.fullName, a.experience?.years ?? 0);
      const change = Math.round((Math.random() * 10 - 5) * 100) / 100;
      const headshot =
        a.headshot?.href ??
        `https://a.espncdn.com/i/headshots/nba/players/full/${a.id}.png`;
      return {
        external_id: `espn_${a.id}`,
        name: a.fullName,
        team: teamName,
        position: a.position?.abbreviation ?? "G",
        price,
        change_percentage: change,
        volume: Math.round(Math.random() * 80000 + 5000),
        market_cap: Math.round(price * 100000),
        high_52w: Math.round(price * 1.55 * 100) / 100,
        low_52w: Math.round(price * 0.6 * 100) / 100,
        image_url: headshot,
      };
    });

    // 4) Dedupe vs existing rows — MATCH BY external_id FIRST (canonical key),
    // then fall back to name for legacy rows without an external_id. This is
    // the fix for the historical duplicate-row bug: ESPN name spellings can
    // drift ("PJ Washington" ↔ "P.J. Washington"), and a name-only match then
    // creates a NEW row on re-seed. External_id is stable across renames.
    const { data: existing } = await supabase.from("players").select("id, name, external_id");
    const { data: excluded } = await supabase.from("excluded_players").select("name, team");
    const excludedSet = new Set((excluded ?? []).map((e) => `${e.name}|${e.team}`));
    const byExternal = new Map(
      (existing ?? [])
        .filter((p) => p.external_id)
        .map((p) => [p.external_id as string, p]),
    );
    const byName = new Map(
      (existing ?? [])
        .filter((p) => !p.external_id) // only legacy rows without external_id
        .map((p) => [p.name, p]),
    );

    rows = rows.filter((r) => !excludedSet.has(`${r.name}|${r.team}`));
    const activeExternalIds = new Set(rows.map((r) => r.external_id));
    const activeNames = new Set(rows.map((r) => r.name));

    const toUpdate: Array<{ id: string; patch: Record<string, unknown> }> = [];
    const toInsert: typeof rows = [];
    for (const r of rows) {
      const ex = byExternal.get(r.external_id) ?? byName.get(r.name);
      if (ex) {
        // Refresh everything except price on re-runs so portfolio refs survive.
        const { price: _p, change_percentage: _c, ...safe } = r;
        toUpdate.push({ id: ex.id, patch: { ...safe, is_active: true } });
      } else {
        toInsert.push(r);
      }
    }

    // Mark players missing from the current ESPN roster as inactive
    // (retired, waived, or overseas). Retain the row so portfolio FKs survive.
    const inactiveIds = (existing ?? [])
      .filter((p) => {
        if (p.external_id) return !activeExternalIds.has(p.external_id);
        return !activeNames.has(p.name);
      })
      .map((p) => p.id);
    if (inactiveIds.length) {
      for (let i = 0; i < inactiveIds.length; i += 200) {
        await supabase
          .from("players")
          .update({ is_active: false })
          .in("id", inactiveIds.slice(i, i + 200));
      }
    }

    // 5) Insert new players in batches
    for (let i = 0; i < toInsert.length; i += 200) {
      const chunk = toInsert.slice(i, i + 200);
      const { error } = await supabase
        .from("players")
        .upsert(chunk, { onConflict: "external_id", ignoreDuplicates: false });
      if (error) throw error;
    }

    // 6) Update existing rows one by one (only ~100, fine)
    for (const u of toUpdate) {
      await supabase.from("players").update(u.patch).eq("id", u.id);
    }


    // 7) Seed minimal price history for new entrants only (existing ones already have it)
    if (toInsert.length > 0) {
      const { data: freshlyAdded } = await supabase
        .from("players")
        .select("id, price")
        .in(
          "external_id",
          toInsert.map((r) => r.external_id),
        );
      const history: { player_id: string; price: number; recorded_at: string }[] = [];
      for (const p of freshlyAdded ?? []) {
        let cur = Number(p.price);
        for (let d = 30; d >= 0; d--) {
          const date = new Date(Date.now() - d * 24 * 60 * 60 * 1000);
          const drift = (Math.random() - 0.5) * 0.04;
          cur = Math.max(1, Math.round(cur * (1 + drift) * 100) / 100);
          history.push({ player_id: p.id, price: cur, recorded_at: date.toISOString() });
        }
      }
      for (let i = 0; i < history.length; i += 500) {
        await supabase.from("price_history").insert(history.slice(i, i + 500));
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        total: rows.length,
        inserted: toInsert.length,
        updated: toUpdate.length,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
