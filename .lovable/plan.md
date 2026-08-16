## Answers to your questions

1. **Cron cost** — Correct, the hourly `snapshot-prices` cron and the daily pipeline run inside Lovable Cloud / Supabase (`pg_cron` + edge functions). They do **not** consume Lovable AI credits or chat message credits. From now on, prices tick every hour and shocks apply on the next daily run (or when you simulate a day).

2. **balldontlie free tier** — No API key required. The free tier is fully public (`https://api.balldontlie.io/v1/*`), which is what `sync-nba-stats` already calls. No secret needed.

## Changes to make

### 3. Dashboard "+0.00%" → real daily gain
In `src/routes/_authenticated/dashboard.tsx`, replace the all-time % (cost-basis vs mark-to-market) with today's actual change:

- Query `net_worth_history` for the earliest entry with `recorded_at >= start_of_today` (local).
- `todayChange = netWorth - startOfDayNetWorth`, `todayPct = todayChange / startOfDayNetWorth * 100`.
- Fallback: if no entry yet today, use the most recent entry before midnight as the baseline (so it doesn't show 0 right after midnight before the first snapshot).
- Update label from "all-time" to "today" and show both the dollar delta and %.

### 4. Dashboard chart 1D / 1W / 1M / Max toggles
Player detail already has working range toggles (they filter `price_history` by timestamp — logic stays). Dashboard chart currently has no toggles.

- Add the same 4-button range switcher above the dashboard line chart.
- Query `net_worth_history` with `.gte("recorded_at", now - hours)` for 1D/1W/1M; no filter for Max.
- Keep the existing synthetic fallback only when the selected range has <2 real points.
- Verify player detail 1D/1W actually renders — the query already filters correctly; once hourly `snapshot-prices` has been running long enough there will be points. No code change needed there beyond confirming.

### 5. Heat check: full-card fiery background (not just an icon)
Two changes:

- **`HeatCheckBadge.tsx` (compact = false, used on player detail)**: remove the `Flame` icon and the `reason` text. Replace inner content with just the words "HEAT CHECK" over an animated multi-stop red/orange/yellow gradient background that fills the whole rectangle (using `bg-[linear-gradient(...)]` with `background-size: 200% 200%` and a `@keyframes` shift animation, plus a pulsing inner glow). Keep the compact pill variant for list rows but also make its background a small animated red-orange gradient rather than a static tint.
- **Player detail page** (`player.$id.tsx`): the container that wraps the heat check badge should also get the fiery animated gradient as its background when the player is heated, so the entire rectangle around the badge shades between deep red, orange, and ember yellow. Remove the "reason" caption/icon on click — just the fiery background communicates it.

### Technical notes
- New CSS keyframes go in `src/styles.css` (e.g., `@keyframes heat-shift` shifting `background-position`, and a slower `heat-pulse` for opacity).
- Daily-gain calc uses `Intl` or `new Date().setHours(0,0,0,0)` for the local day boundary.
- No DB migrations required.
