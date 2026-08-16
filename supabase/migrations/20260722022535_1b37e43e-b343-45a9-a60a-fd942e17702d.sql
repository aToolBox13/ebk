
-- 1) Fractional shares: widen share columns to NUMERIC(20,4)
ALTER TABLE public.portfolios
  ALTER COLUMN shares_owned TYPE numeric(20,4) USING shares_owned::numeric;
ALTER TABLE public.transaction_history
  ALTER COLUMN shares TYPE numeric(20,4) USING shares::numeric;
ALTER TABLE public.pending_orders
  ALTER COLUMN shares TYPE numeric(20,4) USING shares::numeric;

-- 2) Replace execute_buy / execute_sell to accept numeric shares.
DROP FUNCTION IF EXISTS public.execute_buy(uuid, integer);
DROP FUNCTION IF EXISTS public.execute_buy(uuid, integer, text);
DROP FUNCTION IF EXISTS public.execute_sell(uuid, integer);
DROP FUNCTION IF EXISTS public.execute_sell(uuid, integer, text);

CREATE OR REPLACE FUNCTION public.execute_buy(p_player_id uuid, p_shares numeric, p_thesis text DEFAULT NULL::text)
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
  v_shares NUMERIC := ROUND(p_shares::numeric, 4);
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF v_shares IS NULL OR v_shares <= 0 THEN RAISE EXCEPTION 'Shares must be > 0'; END IF;

  INSERT INTO public.profiles (id, username, balance)
  VALUES (v_user, 'player_' || substr(v_user::text, 1, 8), 10000)
  ON CONFLICT (id) DO NOTHING;

  SELECT price INTO v_price FROM public.players WHERE id = p_player_id;
  IF v_price IS NULL THEN RAISE EXCEPTION 'Player not found'; END IF;

  v_total := v_price * v_shares;
  SELECT balance INTO v_balance FROM public.profiles WHERE id = v_user FOR UPDATE;
  IF v_balance IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF v_balance < v_total THEN RAISE EXCEPTION 'Insufficient balance'; END IF;

  INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost, thesis)
  VALUES (v_user, p_player_id, 'BUY', v_shares, v_price, v_total, NULLIF(TRIM(p_thesis), ''));

  SELECT * INTO v_existing FROM public.portfolios WHERE user_id = v_user AND player_id = p_player_id FOR UPDATE;
  IF v_existing.id IS NULL THEN
    INSERT INTO public.portfolios(user_id, player_id, shares_owned, average_buy_price)
    VALUES (v_user, p_player_id, v_shares, v_price);
  ELSE
    UPDATE public.portfolios
    SET shares_owned = v_existing.shares_owned + v_shares,
        average_buy_price = ((v_existing.shares_owned * v_existing.average_buy_price) + (v_shares * v_price)) / (v_existing.shares_owned + v_shares),
        updated_at = now()
    WHERE id = v_existing.id;
  END IF;

  UPDATE public.profiles SET balance = balance - v_total, updated_at = now() WHERE id = v_user;

  RETURN jsonb_build_object('ok', true, 'price', v_price, 'shares', v_shares, 'total', v_total);
END;
$function$;

CREATE OR REPLACE FUNCTION public.execute_sell(p_player_id uuid, p_shares numeric, p_thesis text DEFAULT NULL::text)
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
  v_shares NUMERIC := ROUND(p_shares::numeric, 4);
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF v_shares IS NULL OR v_shares <= 0 THEN RAISE EXCEPTION 'Shares must be > 0'; END IF;

  SELECT price INTO v_price FROM public.players WHERE id = p_player_id;
  IF v_price IS NULL THEN RAISE EXCEPTION 'Player not found'; END IF;

  SELECT * INTO v_existing FROM public.portfolios WHERE user_id = v_user AND player_id = p_player_id FOR UPDATE;
  IF v_existing.id IS NULL OR v_existing.shares_owned < v_shares THEN
    RAISE EXCEPTION 'You do not own enough shares';
  END IF;

  v_total := v_price * v_shares;
  v_delta := (v_price - v_existing.average_buy_price) * v_shares;

  INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost, thesis)
  VALUES (v_user, p_player_id, 'SELL', v_shares, v_price, v_total, NULLIF(TRIM(p_thesis), ''));

  IF v_existing.shares_owned - v_shares <= 0.00005 THEN
    DELETE FROM public.portfolios WHERE id = v_existing.id;
  ELSE
    UPDATE public.portfolios
    SET shares_owned = shares_owned - v_shares,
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

  RETURN jsonb_build_object('ok', true, 'price', v_price, 'shares', v_shares, 'total', v_total, 'realized', v_delta);
END;
$function$;

-- 3) Lock down SECURITY DEFINER helpers callable by anon.
REVOKE EXECUTE ON FUNCTION public.execute_pending_orders() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_league_leaderboard(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_leaderboard() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_league_leaderboard(uuid) TO authenticated;

-- 4) Scope RLS policies to authenticated (least-privilege).
DROP POLICY IF EXISTS "Users create own reports" ON public.message_reports;
DROP POLICY IF EXISTS "Users see own reports" ON public.message_reports;
CREATE POLICY "Users create own reports" ON public.message_reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);
CREATE POLICY "Users see own reports" ON public.message_reports
  FOR SELECT TO authenticated USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users manage own blocks" ON public.user_blocks;
CREATE POLICY "Users manage own blocks" ON public.user_blocks
  FOR ALL TO authenticated
  USING (auth.uid() = blocker_id)
  WITH CHECK (auth.uid() = blocker_id);
