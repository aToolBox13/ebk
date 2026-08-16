
REVOKE EXECUTE ON FUNCTION public.execute_buy(uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.execute_sell(uuid, integer) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.broadcast_trade_to_leagues() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.execute_buy(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.execute_sell(uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) TO authenticated;
