
-- Lesson completions
CREATE TABLE public.lesson_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, lesson_id)
);
GRANT SELECT, INSERT ON public.lesson_completions TO authenticated;
GRANT ALL ON public.lesson_completions TO service_role;
ALTER TABLE public.lesson_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own lesson completions read" ON public.lesson_completions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own lesson completions write" ON public.lesson_completions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Heat check events
CREATE TABLE public.heat_check_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  stat_line JSONB,
  active_until TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX heat_check_active_idx ON public.heat_check_events (player_id, active_until DESC);
GRANT SELECT ON public.heat_check_events TO authenticated;
GRANT ALL ON public.heat_check_events TO service_role;
ALTER TABLE public.heat_check_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "heat check readable" ON public.heat_check_events FOR SELECT TO authenticated USING (true);

-- Thesis + profile additions
ALTER TABLE public.transaction_history ADD COLUMN IF NOT EXISTS thesis TEXT;
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS active_title TEXT DEFAULT 'Uncle Drew',
  ADD COLUMN IF NOT EXISTS bio_thesis TEXT,
  ADD COLUMN IF NOT EXISTS realized_pnl NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS peak_realized_pnl NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS worst_realized_pnl NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_allowance_at TIMESTAMPTZ;

-- Allow signed-in users to read public profile fields (needed for trade journals + titles)
DROP POLICY IF EXISTS "profiles readable by authed" ON public.profiles;
CREATE POLICY "profiles readable by authed" ON public.profiles FOR SELECT TO authenticated USING (true);

-- Allow signed-in users to read every trade's thesis (public trade journal)
DROP POLICY IF EXISTS "trades readable by authed" ON public.transaction_history;
CREATE POLICY "trades readable by authed" ON public.transaction_history FOR SELECT TO authenticated USING (true);

-- Update execute_buy to accept thesis
CREATE OR REPLACE FUNCTION public.execute_buy(p_player_id uuid, p_shares integer, p_thesis text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user UUID := auth.uid();
  v_price NUMERIC;
  v_total NUMERIC;
  v_balance NUMERIC;
  v_existing public.portfolios%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_shares <= 0 THEN RAISE EXCEPTION 'Shares must be > 0'; END IF;

  INSERT INTO public.profiles (id, username, balance)
  VALUES (v_user, 'player_' || substr(v_user::text, 1, 8), 10000)
  ON CONFLICT (id) DO NOTHING;

  SELECT price INTO v_price FROM public.players WHERE id = p_player_id;
  IF v_price IS NULL THEN RAISE EXCEPTION 'Player not found'; END IF;

  v_total := v_price * p_shares;
  SELECT balance INTO v_balance FROM public.profiles WHERE id = v_user FOR UPDATE;
  IF v_balance IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF v_balance < v_total THEN RAISE EXCEPTION 'Insufficient balance'; END IF;

  INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost, thesis)
  VALUES (v_user, p_player_id, 'BUY', p_shares, v_price, v_total, NULLIF(TRIM(p_thesis), ''));

  SELECT * INTO v_existing FROM public.portfolios WHERE user_id = v_user AND player_id = p_player_id FOR UPDATE;
  IF v_existing.id IS NULL THEN
    INSERT INTO public.portfolios(user_id, player_id, shares_owned, average_buy_price)
    VALUES (v_user, p_player_id, p_shares, v_price);
  ELSE
    UPDATE public.portfolios
    SET shares_owned = v_existing.shares_owned + p_shares,
        average_buy_price = ((v_existing.shares_owned * v_existing.average_buy_price) + (p_shares * v_price)) / (v_existing.shares_owned + p_shares),
        updated_at = now()
    WHERE id = v_existing.id;
  END IF;

  UPDATE public.profiles SET balance = balance - v_total, updated_at = now() WHERE id = v_user;

  RETURN jsonb_build_object('ok', true, 'price', v_price, 'total', v_total);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.execute_buy(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_buy(uuid, integer, text) TO authenticated;

-- Update execute_sell to accept thesis + update realized PnL
CREATE OR REPLACE FUNCTION public.execute_sell(p_player_id uuid, p_shares integer, p_thesis text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user UUID := auth.uid();
  v_price NUMERIC;
  v_total NUMERIC;
  v_existing public.portfolios%ROWTYPE;
  v_delta NUMERIC;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF p_shares <= 0 THEN RAISE EXCEPTION 'Shares must be > 0'; END IF;

  SELECT price INTO v_price FROM public.players WHERE id = p_player_id;
  IF v_price IS NULL THEN RAISE EXCEPTION 'Player not found'; END IF;

  SELECT * INTO v_existing FROM public.portfolios WHERE user_id = v_user AND player_id = p_player_id FOR UPDATE;
  IF v_existing.id IS NULL OR v_existing.shares_owned < p_shares THEN
    RAISE EXCEPTION 'You do not own enough shares';
  END IF;

  v_total := v_price * p_shares;
  v_delta := (v_price - v_existing.average_buy_price) * p_shares;

  INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost, thesis)
  VALUES (v_user, p_player_id, 'SELL', p_shares, v_price, v_total, NULLIF(TRIM(p_thesis), ''));

  IF v_existing.shares_owned - p_shares = 0 THEN
    DELETE FROM public.portfolios WHERE id = v_existing.id;
  ELSE
    UPDATE public.portfolios
    SET shares_owned = shares_owned - p_shares,
        updated_at = now()
    WHERE id = v_existing.id;
  END IF;

  UPDATE public.profiles
    SET balance = balance + v_total,
        realized_pnl = realized_pnl + v_delta,
        peak_realized_pnl = GREATEST(peak_realized_pnl, realized_pnl + v_delta),
        worst_realized_pnl = LEAST(worst_realized_pnl, realized_pnl + v_delta),
        updated_at = now()
    WHERE id = v_user;

  RETURN jsonb_build_object('ok', true, 'price', v_price, 'total', v_total, 'realized', v_delta);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.execute_sell(uuid, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_sell(uuid, integer, text) TO authenticated;

-- Weekly Draft Bucks allowance
CREATE OR REPLACE FUNCTION public.claim_weekly_allowance()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user UUID := auth.uid();
  v_last TIMESTAMPTZ;
  v_next_at TIMESTAMPTZ;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT last_allowance_at INTO v_last FROM public.profiles WHERE id = v_user FOR UPDATE;

  IF v_last IS NOT NULL AND v_last > now() - INTERVAL '7 days' THEN
    v_next_at := v_last + INTERVAL '7 days';
    RETURN jsonb_build_object('ok', false, 'reason', 'too_soon', 'next_at', v_next_at);
  END IF;

  UPDATE public.profiles
    SET balance = balance + 10,
        last_allowance_at = now(),
        updated_at = now()
    WHERE id = v_user;

  RETURN jsonb_build_object('ok', true, 'granted', 10, 'next_at', now() + INTERVAL '7 days');
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.claim_weekly_allowance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_weekly_allowance() TO authenticated;
