
-- Helper: is the current user a member of a given league?
CREATE OR REPLACE FUNCTION public.is_league_member(_league_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.league_members
    WHERE league_id = _league_id AND user_id = _user_id
  )
$$;

REVOKE ALL ON FUNCTION public.is_league_member(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) TO authenticated;

-- LEAGUES: restrict SELECT to members or creator
DROP POLICY IF EXISTS "Leagues viewable by authenticated" ON public.leagues;
DROP POLICY IF EXISTS "Leagues are viewable by everyone" ON public.leagues;
CREATE POLICY "Leagues visible to members or creator"
  ON public.leagues FOR SELECT
  TO authenticated
  USING (creator_id = auth.uid() OR public.is_league_member(id, auth.uid()));

-- LEAGUE_MEMBERS: restrict SELECT to members of the same league
DROP POLICY IF EXISTS "League members viewable by authenticated" ON public.league_members;
DROP POLICY IF EXISTS "League members are viewable by everyone" ON public.league_members;
CREATE POLICY "League members visible to fellow members"
  ON public.league_members FOR SELECT
  TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));

-- TRANSACTION_HISTORY: restrict policies to authenticated role
DROP POLICY IF EXISTS "Users view own transactions" ON public.transaction_history;
DROP POLICY IF EXISTS "Users insert own transactions" ON public.transaction_history;
CREATE POLICY "Users view own transactions"
  ON public.transaction_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users insert own transactions"
  ON public.transaction_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- PORTFOLIOS: restrict to authenticated
DROP POLICY IF EXISTS "Users manage own portfolio" ON public.portfolios;
CREATE POLICY "Users manage own portfolio"
  ON public.portfolios FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- NET_WORTH_HISTORY: restrict to authenticated
DROP POLICY IF EXISTS "Users view own net worth" ON public.net_worth_history;
DROP POLICY IF EXISTS "Users insert own net worth" ON public.net_worth_history;
CREATE POLICY "Users view own net worth"
  ON public.net_worth_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Users insert own net worth"
  ON public.net_worth_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
