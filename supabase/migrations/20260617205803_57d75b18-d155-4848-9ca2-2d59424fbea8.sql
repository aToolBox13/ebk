
-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  balance NUMERIC NOT NULL DEFAULT 10000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- PLAYERS
CREATE TABLE public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT UNIQUE,
  name TEXT NOT NULL,
  team TEXT,
  position TEXT,
  price NUMERIC NOT NULL DEFAULT 100,
  image_url TEXT,
  change_percentage NUMERIC NOT NULL DEFAULT 0,
  volume NUMERIC NOT NULL DEFAULT 0,
  market_cap NUMERIC NOT NULL DEFAULT 0,
  high_52w NUMERIC,
  low_52w NUMERIC,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.players TO authenticated, anon;
GRANT ALL ON public.players TO service_role;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players viewable by everyone" ON public.players FOR SELECT USING (true);

-- PRICE HISTORY
CREATE TABLE public.price_history (
  id BIGSERIAL PRIMARY KEY,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  price NUMERIC NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_price_history_player ON public.price_history(player_id, recorded_at DESC);
GRANT SELECT ON public.price_history TO authenticated, anon;
GRANT ALL ON public.price_history TO service_role;
ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Price history viewable by everyone" ON public.price_history FOR SELECT USING (true);

-- PORTFOLIOS
CREATE TABLE public.portfolios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  shares_owned INTEGER NOT NULL DEFAULT 0,
  average_buy_price NUMERIC NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, player_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.portfolios TO authenticated;
GRANT ALL ON public.portfolios TO service_role;
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Portfolios viewable by everyone" ON public.portfolios FOR SELECT USING (true);
CREATE POLICY "Users manage own portfolio" ON public.portfolios FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- TRANSACTION HISTORY
CREATE TABLE public.transaction_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('BUY','SELL')),
  shares INTEGER NOT NULL,
  price_per_share NUMERIC NOT NULL,
  total_cost NUMERIC NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.transaction_history TO authenticated;
GRANT ALL ON public.transaction_history TO service_role;
ALTER TABLE public.transaction_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own transactions" ON public.transaction_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own transactions" ON public.transaction_history FOR INSERT WITH CHECK (auth.uid() = user_id);

-- NET WORTH HISTORY
CREATE TABLE public.net_worth_history (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  net_worth NUMERIC NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_nwh_user ON public.net_worth_history(user_id, recorded_at DESC);
GRANT SELECT, INSERT ON public.net_worth_history TO authenticated;
GRANT ALL ON public.net_worth_history TO service_role;
ALTER TABLE public.net_worth_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own net worth" ON public.net_worth_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own net worth" ON public.net_worth_history FOR INSERT WITH CHECK (auth.uid() = user_id);

-- LEAGUES
CREATE TABLE public.leagues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.leagues TO authenticated;
GRANT ALL ON public.leagues TO service_role;
ALTER TABLE public.leagues ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Leagues viewable by authenticated" ON public.leagues FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can create leagues" ON public.leagues FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Creators can update league" ON public.leagues FOR UPDATE USING (auth.uid() = creator_id);

-- LEAGUE MEMBERS
CREATE TABLE public.league_members (
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.league_members TO authenticated;
GRANT ALL ON public.league_members TO service_role;
ALTER TABLE public.league_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "League members viewable by authenticated" ON public.league_members FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can join" ON public.league_members FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can leave" ON public.league_members FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, email, balance)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1) || '_' || substr(NEW.id::text, 1, 4)),
    NEW.email,
    10000
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- BUY transaction RPC (atomic)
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

  SELECT price INTO v_price FROM public.players WHERE id = p_player_id;
  IF v_price IS NULL THEN RAISE EXCEPTION 'Player not found'; END IF;

  v_total := v_price * p_shares;
  SELECT balance INTO v_balance FROM public.profiles WHERE id = v_user FOR UPDATE;
  IF v_balance < v_total THEN RAISE EXCEPTION 'Insufficient balance'; END IF;

  INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost)
  VALUES (v_user, p_player_id, 'BUY', p_shares, v_price, v_total);

  SELECT * INTO v_existing FROM public.portfolios WHERE user_id = v_user AND player_id = p_player_id;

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

-- SELL transaction RPC (atomic)
CREATE OR REPLACE FUNCTION public.execute_sell(p_player_id UUID, p_shares INTEGER)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_price NUMERIC;
  v_total NUMERIC;
  v_existing public.portfolios%ROWTYPE;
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

  INSERT INTO public.transaction_history(user_id, player_id, type, shares, price_per_share, total_cost)
  VALUES (v_user, p_player_id, 'SELL', p_shares, v_price, v_total);

  IF v_existing.shares_owned - p_shares = 0 THEN
    DELETE FROM public.portfolios WHERE id = v_existing.id;
  ELSE
    UPDATE public.portfolios
    SET shares_owned = shares_owned - p_shares,
        updated_at = now()
    WHERE id = v_existing.id;
  END IF;

  UPDATE public.profiles SET balance = balance + v_total, updated_at = now() WHERE id = v_user;

  RETURN jsonb_build_object('ok', true, 'price', v_price, 'total', v_total);
END;
$$;

GRANT EXECUTE ON FUNCTION public.execute_buy(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sell(UUID, INTEGER) TO authenticated;
