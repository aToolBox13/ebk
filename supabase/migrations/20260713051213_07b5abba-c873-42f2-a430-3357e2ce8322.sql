-- 1) transaction_history: drop the permissive SELECT policy; keep the owner-only one.
DROP POLICY IF EXISTS "trades readable by authed" ON public.transaction_history;

-- 2) storage.objects: restrict league-banners SELECT to league members only.
DROP POLICY IF EXISTS "League banners: signed-in read" ON storage.objects;
CREATE POLICY "League banners: member read"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'league-banners'
    AND public.is_league_member(
      NULLIF(split_part(objects.name, '/', 1), '')::uuid,
      auth.uid()
    )
  );

-- 3) Lock down SECURITY DEFINER helper functions from signed-in users.
--    Service role retains access. Trigger functions still fire because triggers
--    execute regardless of grants. is_league_member stays callable so RLS
--    policies that reference it continue to work.
REVOKE EXECUTE ON FUNCTION public.get_cron_secret() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.broadcast_trade_to_leagues() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_pending_orders_updated_at() FROM PUBLIC, anon, authenticated;