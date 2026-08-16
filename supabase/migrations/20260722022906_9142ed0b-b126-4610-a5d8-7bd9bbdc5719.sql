
DROP POLICY IF EXISTS "Creators can update league" ON public.leagues;
DROP POLICY IF EXISTS "Creators can delete league" ON public.leagues;
CREATE POLICY "Creators can update league" ON public.leagues
  FOR UPDATE TO authenticated USING (auth.uid() = creator_id) WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Creators can delete league" ON public.leagues
  FOR DELETE TO authenticated USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Users can insert own reports" ON public.message_reports;
DROP POLICY IF EXISTS "Users can view own reports" ON public.message_reports;
CREATE POLICY "Users can insert own reports" ON public.message_reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);
CREATE POLICY "Users can view own reports" ON public.message_reports
  FOR SELECT TO authenticated USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users manage own blocks" ON public.user_blocks;
CREATE POLICY "Users manage own blocks" ON public.user_blocks
  FOR ALL TO authenticated USING (auth.uid() = blocker_id) WITH CHECK (auth.uid() = blocker_id);

REVOKE ALL ON FUNCTION public.execute_buy(uuid, numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.execute_sell(uuid, numeric, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_weekly_allowance() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_my_account() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_league_by_code(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_leaderboard() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_league_leaderboard(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.execute_pending_orders() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_league_member(uuid, uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.execute_buy(uuid, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sell(uuid, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_weekly_allowance() TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_league_by_code(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_leaderboard() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_league_leaderboard(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_pending_orders() TO service_role;
