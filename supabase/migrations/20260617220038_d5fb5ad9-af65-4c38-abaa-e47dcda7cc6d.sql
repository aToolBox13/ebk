CREATE OR REPLACE FUNCTION public.execute_buy(p_player_id UUID, p_shares INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost)
  VALUES (v_user, p_player_id, 'BUY', p_shares, v_price, v_total);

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
$$;

CREATE OR REPLACE FUNCTION public.ensure_profile()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  INSERT INTO public.profiles (id, username, balance)
  VALUES (v_user, 'player_' || substr(v_user::text, 1, 8), 10000)
  ON CONFLICT (id) DO NOTHING;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user;
  RETURN v_profile;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ensure_profile() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.ensure_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.execute_buy(UUID, INTEGER) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.execute_buy(UUID, INTEGER) FROM PUBLIC, anon;