ALTER TABLE public.players ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
CREATE INDEX IF NOT EXISTS players_is_active_idx ON public.players (is_active);