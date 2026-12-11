// One-time script. Run on your computer (needs Node 18+), NOT in Supabase.
//   node backfill-ratings.mjs
// It reads last season's finished games from ESPN, works out each player's average
// Game Score, and writes 02_init_ratings.sql. You paste that file into the Supabase SQL Editor.
// Takes roughly 5 to 10 minutes. Nothing here needs a password or key.
import { writeFileSync } from "node:fs";

const ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba";
const START = "2025-10-21";
const END = "2026-04-13";
const MIN_MINUTES = 10;
const LAST_N_GAMES = 40;
const MIN_GAMES = 10;
const CONCURRENCY = 6;

const IDS = new Set("3945274,3112335,3202,4065648,4278073,4701230,3934719,4594268,3917376,3908809,5041939,3934672,5104157,3936299,6450,3032977,3136195,4871144,4278104,4432166,3136193,4433134,3975,4433255,4431678,4432816,6583,1966,4066457,4684740,4395628,5142718,4683021,5037871,4066261,4396993,4433287,3992,3149673,6430,5160992,5105565,4278039,4432158,4279888,4431680,3913176,4593803,5095151,2991230,2490149,4277905,4396907,4066354,6442,4433627,3078576,6606,4845367,3032976,5124612,4433621,5061575,4591725,4432573,3059318,6478,4431671,4397688,3468,4066336,5041935,4066211,4683778,3978,4277919,4277961,3064514,4278562,4566434,4066648,5041955,4871145,3155942,4065733,4395625,3136196,4576087,4066383,5254165,4869342,4066328,3064290,2583632,3062679,4395725,4395651,4712849,5142620,4017837,3074213,3064440,4351851,4065670,4432639,4278078,4278067,4397251,4869780,4066320,4396971,4222252,3102529,4914336,2595516,3936099,6440,4066372,4433083,4433136,4900671,4711294,4397140,4397424,4397821,3133628,3147657,3995,4433137,4397002,4066993,2995706,3157465,4684742,4873138,4431679,4701232,5106268,4066259,4395630,2991070,4432170,5101761,5164559,3032979,4898371,5105623,4351852,5104155,4433247,4277956,4395723,4593841,3064560,4592691,4066650,4395724,5144091,4432827,5258459,2596112,2993874,6475,3134903,5105837,4873153,3934673,3914044,4432646,4702602,5105841,4278580,69024,4278129,4397475,4700873,4433249,4395702,4431736,4395626,4277847,4065732,4397077,5105809,4433174,4592479,5082206,5105462,4873090,3135045,3907497,4701225,3442,2531367,5174563,5101845,5281370,4397014,4277890,3102530,4432735,5149115,3134932,3102531,4712896,3134907,4601025,5107199,5108024,3155526,4277964,2990992,4397784,3133603,4592965,4398207,4432171,4278402,3134908,4278076,4903027,4395712,5041951,5106674,4278049,4592427,3137259,3908845,4684806,4432241,4702049,4432452,5175643,4066436,2990984,4066218,2488653,5175737,4278594,2528426,4277811,5105839,4683689,4576060,4065778,3133635,5203685,5279129,2528210,4709138,4277951,4437244,4278585,6589,5113969,4848625,4683634,4017844,4432810,4065804,3913174,4396818,4592979,4065731,4432247,5211175,3899664,4711272,4066399,4278077,5106060,4251,4397886,4781746,2530530,5211176,3136776,4712863,4997536,5214640,5149077,6578,4702384,4277813,4713010,5105592,4702382,4592435,4397136,3059319,5214637,4432822,5144126,4348700,3150844,5093267,4433629,4997537,6609,3138196,4683742,4594327,5279130,4433623,3934723,4065663,4433192,4397183,4395623,2580365,5105806,5279133,4432165,4431778,4432847,4397189,4396909,4601023,4683692,4431675,5105626,2578239,3912848,4066757,5142621,3133626,4432907,4277843,3448,4397882,4576086,4711297,4432586,2991235,5107173,2960236,4702352,4702134,4600663,4278053,4431767,4845374,4683678,4683747,5174983,4432582,3449,5060631,4997526,4593016,5231919,4701208,4897696,4684793,4888725,4432848,4432107,3064482,4433607,4687718,5106262,4397654,5041953,4433246,69047,2991043,5075626,4602025,5105977,4278516,2991350,5184016,6477,5112087,5114350,5241364,5175647,3155535,5238230,4592492,5106283,3135046,3213,4277848,4431684,4595400,4397179,4431786,4291678,4397040,4701233,4431823,4684272,4870562,4593125,4432823,4280245,4610139,4868423,5107818,3986,5061589,4432181,2990962,5023693,5107157,4067017,4065673,4433149,4895758,4277922,4432811,3907823,4917149,3136777,4433225,4683771,4278572,4606840,6585,2489663,5174655,4066262,4066387,4683688,4432194,4700852,4702177,4431941,69058,5167876,3907498,4398390,5061568,3146557,4683935,5106058,4397114,4432117,2999547,4709131,4279318,4703889,4432737,5107968,5105550,4592829,5061585,4897262,5239561,4896372,4997528,5061603,4592699,4397233,4277869,5157066,5170947,4065813,4431752,5105571,4279118,4838721,4023,2326307,4431893,4433076,3934620,4592714,3138160,4593043,3134916,4433144,4683766,4397449,4592933,2991139,5106261,5106258,4898238,2581018,4431785,4585618,5037878,4431687,4397020,4433569,4578893,5289900,3209,4683024,6580,5157587,69069,5105832,4432887,4702972,3416,2578185,4278355,2581184,4870564,3102533,5159925,4433188,4702745,4592686,5105337,5105637,4431690,4683774,5044385,5081727,4871141,4280151,3914285,4590360,5242502,3922230,4432446,3012,4433133,4397018,4592187,4432821,4065654,5037873,4897943,3195,5242496,4432819,5217746,4873201,4697268,4898369,4592857,4433268,4703115,4845363,5159895,5060701,4897438,4279147,4432190,6427,4684275,5105553,4432645,3037789,2968436,4706557,4397071,4431714,4411057,4683750,4432180,4701992".split(","));

const num = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const pair = (v) => { const [m, a] = String(v ?? "0-0").split("-"); return [num(m), num(a)]; };

async function getJson(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((res) => setTimeout(res, 500 * (i + 1)));
  }
  return null;
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  }));
  return out;
}

function gameScore(s) {
  return s.pts + 0.4 * s.fgm - 0.7 * s.fga - 0.4 * (s.fta - s.ftm) +
    0.7 * s.oreb + 0.3 * s.dreb + s.stl + 0.7 * s.ast + 0.7 * s.blk - 0.4 * s.pf - s.tov;
}

function parseBox(summary) {
  const out = [];
  for (const team of summary?.boxscore?.players ?? []) {
    for (const block of team.statistics ?? []) {
      const keys = block.keys ?? [];
      const labels = block.labels ?? [];
      const idx = (k, l) => { let i = keys.indexOf(k); if (i < 0) i = labels.indexOf(l); return i; };
      const I = {
        min: idx("minutes", "MIN"), pts: idx("points", "PTS"),
        fg: idx("fieldGoalsMade-fieldGoalsAttempted", "FG"),
        ft: idx("freeThrowsMade-freeThrowsAttempted", "FT"),
        oreb: idx("offensiveRebounds", "OREB"), dreb: idx("defensiveRebounds", "DREB"),
        ast: idx("assists", "AST"), stl: idx("steals", "STL"), blk: idx("blocks", "BLK"),
        tov: idx("turnovers", "TO"), pf: idx("fouls", "PF"),
      };
      if (Object.values(I).some((i) => i < 0)) continue;
      for (const a of block.athletes ?? []) {
        if (a.didNotPlay || !a.stats?.length) continue;
        const st = a.stats;
        const minutes = num(st[I.min]);
        if (minutes < MIN_MINUTES) continue;
        const [fgm, fga] = pair(st[I.fg]);
        const [ftm, fta] = pair(st[I.ft]);
        out.push({
          id: String(a.athlete?.id), minutes,
          gs: gameScore({
            pts: num(st[I.pts]), fgm, fga, ftm, fta, oreb: num(st[I.oreb]), dreb: num(st[I.dreb]),
            stl: num(st[I.stl]), ast: num(st[I.ast]), blk: num(st[I.blk]), pf: num(st[I.pf]), tov: num(st[I.tov]),
          }),
        });
      }
    }
  }
  return out;
}

// 1. list days
const days = [];
for (let d = new Date(START + "T00:00:00Z"); d <= new Date(END + "T00:00:00Z"); d = new Date(d.getTime() + 86400000)) {
  days.push(d.toISOString().slice(0, 10).replaceAll("-", ""));
}
console.log("Reading " + days.length + " days of scoreboards...");
const boards = await pool(days, CONCURRENCY, (d) => getJson(ESPN + "/scoreboard?dates=" + d));

const events = new Map();
for (const b of boards) {
  for (const e of b?.events ?? []) {
    if (!e?.status?.type?.completed) continue;
    if (Number(e?.season?.type) !== 2) continue; // regular season only
    events.set(String(e.id), { id: String(e.id), date: e.date });
  }
}
const list = [...events.values()].sort((a, b) => a.date.localeCompare(b.date));
console.log("Found " + list.length + " regular-season games. Reading box scores...");

// 2. box scores
const perPlayer = new Map(); // id -> [{date, gs}]
let done = 0;
await pool(list, CONCURRENCY, async (ev) => {
  const summary = await getJson(ESPN + "/summary?event=" + ev.id);
  if (summary) {
    for (const line of parseBox(summary)) {
      if (!IDS.has(line.id)) continue;
      if (!perPlayer.has(line.id)) perPlayer.set(line.id, []);
      perPlayer.get(line.id).push({ date: ev.date, gs: line.gs });
    }
  }
  if (++done % 100 === 0) console.log("  " + done + " / " + list.length);
});

// 3. average of the last N qualifying games
const rows = [];
for (const [id, games] of perPlayer) {
  if (games.length < MIN_GAMES) continue;
  games.sort((a, b) => a.date.localeCompare(b.date));
  const recent = games.slice(-LAST_N_GAMES);
  const avg = recent.reduce((s, g) => s + g.gs, 0) / recent.length;
  rows.push({ id, rating: Math.max(1, Math.round(avg * 100) / 100), games: games.length });
}
console.log("Players with enough games to rate: " + rows.length);

const values = rows.map((r) => "('espn_" + r.id + "', " + r.rating + ", " + r.games + ")").join(",\n  ");

const sql = `-- Generated by backfill-ratings.mjs. Run once in the Supabase SQL Editor.
-- Anchors every ACTIVE player's rating to last season's average Game Score and
-- anchors the price to whatever their price is right now.
-- Players without enough games (rookies, etc.) get a rating that matches their current price.
with v(external_id, rating, games) as (values
  ${values}
),
base as (
  select p.id, p.price, v.rating, v.games
  from public.players p
  left join v on v.external_id = p.external_id
  where p.is_active
),
k as (
  select percentile_cont(0.5) within group (order by price / power(rating + 10, 1.5)) as k
  from base where rating is not null
),
final as (
  select b.id, b.price,
         coalesce(b.rating, power(b.price / (select k from k), 2.0 / 3.0) - 10) as rating
  from base b
)
insert into public.player_pricing (player_id, rating, anchor_rating, anchor_price, offset_pct, games_counted, last_game_at)
select id, greatest(rating, 1), greatest(rating, 1), price, 0, 0, null from final
on conflict (player_id) do update set
  rating = excluded.rating,
  anchor_rating = excluded.anchor_rating,
  anchor_price = excluded.anchor_price,
  offset_pct = 0,
  games_counted = 0,
  last_game_at = null,
  updated_at = now();

select count(*) as players_initialised from public.player_pricing;
`;

writeFileSync("02_init_ratings.sql", sql);
console.log("Done. Wrote 02_init_ratings.sql");
