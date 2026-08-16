
TRUNCATE TABLE public.price_history RESTART IDENTITY;
INSERT INTO public.price_history (player_id, price, recorded_at)
SELECT id, price, now() FROM public.players;
UPDATE public.players SET high_52w = price, low_52w = price, change_percentage = 0;

CREATE TABLE public.player_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  season TEXT NOT NULL,
  games_played INTEGER DEFAULT 0,
  minutes_per_game NUMERIC DEFAULT 0,
  points_per_game NUMERIC DEFAULT 0,
  rebounds_per_game NUMERIC DEFAULT 0,
  assists_per_game NUMERIC DEFAULT 0,
  steals_per_game NUMERIC DEFAULT 0,
  blocks_per_game NUMERIC DEFAULT 0,
  turnovers_per_game NUMERIC DEFAULT 0,
  true_shooting_pct NUMERIC DEFAULT 0,
  usage_rate NUMERIC DEFAULT 0,
  win_shares NUMERIC DEFAULT 0,
  bpm NUMERIC DEFAULT 0,
  role_multiplier NUMERIC DEFAULT 1.0,
  team_context_multiplier NUMERIC DEFAULT 1.0,
  fair_value NUMERIC,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(player_id, season)
);
GRANT SELECT ON public.player_stats TO authenticated, anon;
GRANT ALL ON public.player_stats TO service_role;
ALTER TABLE public.player_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Stats viewable by everyone" ON public.player_stats FOR SELECT USING (true);

CREATE TABLE public.market_shocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  shock_type TEXT NOT NULL,
  magnitude NUMERIC NOT NULL,
  headline TEXT,
  source_url TEXT,
  decay_days INTEGER NOT NULL DEFAULT 7,
  applied BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.market_shocks TO authenticated, anon;
GRANT ALL ON public.market_shocks TO service_role;
ALTER TABLE public.market_shocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Shocks viewable by everyone" ON public.market_shocks FOR SELECT USING (true);
