
-- 1) Fuzzy league code join (tolerates 0↔O, 1↔I confusion)
CREATE OR REPLACE FUNCTION public.join_league_by_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_league public.leagues%ROWTYPE;
  v_norm  TEXT;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  v_norm := translate(upper(TRIM(p_code)), '0O1I', 'OO11');
  SELECT * INTO v_league
    FROM public.leagues
    WHERE translate(upper(code), '0O1I', 'OO11') = v_norm
    LIMIT 1;
  IF v_league.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;
  INSERT INTO public.league_members(league_id, user_id)
    VALUES (v_league.id, v_user)
    ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'league_id', v_league.id, 'name', v_league.name);
END;
$$;
REVOKE ALL ON FUNCTION public.join_league_by_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_league_by_code(text) TO authenticated;

-- 2) Public leaderboard aggregate (bypasses portfolios RLS safely).
CREATE OR REPLACE FUNCTION public.get_leaderboard()
RETURNS TABLE(id uuid, username text, balance numeric, holdings numeric, net_worth numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.username,
    p.balance,
    COALESCE(h.holdings, 0) AS holdings,
    p.balance + COALESCE(h.holdings, 0) AS net_worth
  FROM public.profiles p
  LEFT JOIN (
    SELECT pf.user_id, SUM(pf.shares_owned * pl.price)::numeric AS holdings
      FROM public.portfolios pf
      JOIN public.players pl ON pl.id = pf.player_id
     GROUP BY pf.user_id
  ) h ON h.user_id = p.id
  ORDER BY net_worth DESC;
$$;
REVOKE ALL ON FUNCTION public.get_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_leaderboard() TO authenticated;

-- Same, scoped to a league.
CREATE OR REPLACE FUNCTION public.get_league_leaderboard(p_league_id uuid)
RETURNS TABLE(id uuid, username text, balance numeric, holdings numeric, net_worth numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    p.id,
    p.username,
    p.balance,
    COALESCE(h.holdings, 0) AS holdings,
    p.balance + COALESCE(h.holdings, 0) AS net_worth
  FROM public.league_members lm
  JOIN public.profiles p ON p.id = lm.user_id
  LEFT JOIN (
    SELECT pf.user_id, SUM(pf.shares_owned * pl.price)::numeric AS holdings
      FROM public.portfolios pf
      JOIN public.players pl ON pl.id = pf.player_id
     GROUP BY pf.user_id
  ) h ON h.user_id = p.id
  WHERE lm.league_id = p_league_id
  ORDER BY net_worth DESC;
$$;
REVOKE ALL ON FUNCTION public.get_league_leaderboard(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_league_leaderboard(uuid) TO authenticated;

-- 3) Advanced order execution engine.
CREATE OR REPLACE FUNCTION public.execute_pending_orders()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  o RECORD;
  v_price NUMERIC;
  v_total NUMERIC;
  v_owned INTEGER;
  v_balance NUMERIC;
  v_filled INTEGER := 0;
  v_cancelled INTEGER := 0;
  v_should_fill BOOLEAN;
  v_fill_price NUMERIC;
BEGIN
  -- Expire past-TIF orders first.
  UPDATE public.pending_orders
     SET status = 'EXPIRED', updated_at = now()
   WHERE status = 'OPEN'
     AND expires_at IS NOT NULL
     AND expires_at < now();

  FOR o IN
    SELECT po.*, pl.price AS current_price
      FROM public.pending_orders po
      JOIN public.players pl ON pl.id = po.player_id
     WHERE po.status = 'OPEN'
     FOR UPDATE OF po
  LOOP
    v_price := o.current_price;
    v_should_fill := FALSE;
    v_fill_price := v_price;

    IF o.kind = 'STOP_LOSS' THEN
      -- sell when price falls to trigger; market fill
      IF v_price <= o.trigger_price THEN v_should_fill := TRUE; v_fill_price := v_price; END IF;
    ELSIF o.kind = 'TAKE_PROFIT' THEN
      -- sell when price rises to trigger
      IF v_price >= o.trigger_price THEN v_should_fill := TRUE; v_fill_price := v_price; END IF;
    ELSIF o.kind = 'STOP_LIMIT' THEN
      -- triggers when price <= trigger; only fills if market >= limit
      IF v_price <= o.trigger_price AND v_price >= COALESCE(o.limit_price, 0) THEN
        v_should_fill := TRUE; v_fill_price := GREATEST(v_price, COALESCE(o.limit_price, v_price));
      END IF;
    ELSIF o.kind = 'LIMIT_BUY' THEN
      -- buy when price falls to limit
      IF v_price <= COALESCE(o.limit_price, o.trigger_price) THEN
        v_should_fill := TRUE; v_fill_price := v_price;
      END IF;
    ELSIF o.kind = 'SHORT' THEN
      -- short entry: opens a short at trigger price when the market crosses it.
      -- Simplified: fill immediately at current price; return collateral + P&L on close is out of scope,
      -- so we credit shares as a synthetic sell (user receives cash proceeds, no position tracked).
      IF v_price <= o.trigger_price THEN
        v_should_fill := TRUE; v_fill_price := v_price;
      END IF;
    END IF;

    IF NOT v_should_fill THEN CONTINUE; END IF;

    IF o.kind IN ('STOP_LOSS','TAKE_PROFIT','STOP_LIMIT') THEN
      -- SELL path — ensure user still owns the shares.
      SELECT shares_owned INTO v_owned
        FROM public.portfolios
        WHERE user_id = o.user_id AND player_id = o.player_id
        FOR UPDATE;
      IF v_owned IS NULL OR v_owned < o.shares THEN
        UPDATE public.pending_orders SET status='CANCELLED', updated_at=now() WHERE id = o.id;
        v_cancelled := v_cancelled + 1;
        CONTINUE;
      END IF;
      v_total := v_fill_price * o.shares;
      INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost)
        VALUES (o.user_id, o.player_id, 'SELL', o.shares, v_fill_price, v_total);
      IF v_owned - o.shares = 0 THEN
        DELETE FROM public.portfolios WHERE user_id = o.user_id AND player_id = o.player_id;
      ELSE
        UPDATE public.portfolios
           SET shares_owned = shares_owned - o.shares, updated_at = now()
         WHERE user_id = o.user_id AND player_id = o.player_id;
      END IF;
      UPDATE public.profiles
         SET balance = balance + v_total, updated_at = now()
       WHERE id = o.user_id;
    ELSIF o.kind = 'LIMIT_BUY' THEN
      v_total := v_fill_price * o.shares;
      SELECT balance INTO v_balance FROM public.profiles WHERE id = o.user_id FOR UPDATE;
      IF v_balance IS NULL OR v_balance < v_total THEN
        UPDATE public.pending_orders SET status='CANCELLED', updated_at=now() WHERE id = o.id;
        v_cancelled := v_cancelled + 1;
        CONTINUE;
      END IF;
      INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost)
        VALUES (o.user_id, o.player_id, 'BUY', o.shares, v_fill_price, v_total);
      INSERT INTO public.portfolios(user_id, player_id, shares_owned, average_buy_price)
        VALUES (o.user_id, o.player_id, o.shares, v_fill_price)
        ON CONFLICT (user_id, player_id) DO UPDATE
          SET shares_owned = public.portfolios.shares_owned + EXCLUDED.shares_owned,
              average_buy_price = ((public.portfolios.shares_owned * public.portfolios.average_buy_price)
                                   + (EXCLUDED.shares_owned * EXCLUDED.average_buy_price))
                                  / (public.portfolios.shares_owned + EXCLUDED.shares_owned),
              updated_at = now();
      UPDATE public.profiles SET balance = balance - v_total, updated_at = now() WHERE id = o.user_id;
    ELSIF o.kind = 'SHORT' THEN
      -- Simplified: credit proceeds now; collateral was locked at placement (not persisted here).
      v_total := v_fill_price * o.shares;
      INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost)
        VALUES (o.user_id, o.player_id, 'SELL', o.shares, v_fill_price, v_total);
      UPDATE public.profiles SET balance = balance + v_total, updated_at = now() WHERE id = o.user_id;
    END IF;

    UPDATE public.pending_orders
       SET status='FILLED', filled_at=now(), fill_price=v_fill_price, updated_at=now()
     WHERE id = o.id;
    v_filled := v_filled + 1;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'filled', v_filled, 'cancelled', v_cancelled);
END;
$$;
REVOKE ALL ON FUNCTION public.execute_pending_orders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.execute_pending_orders() TO service_role;

-- Ensure portfolios has a unique constraint for ON CONFLICT above.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'portfolios_user_player_unique'
  ) THEN
    ALTER TABLE public.portfolios
      ADD CONSTRAINT portfolios_user_player_unique UNIQUE (user_id, player_id);
  END IF;
END $$;
