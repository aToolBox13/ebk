
-- 1) Move pg_net out of the public schema (drop + recreate; SET SCHEMA unsupported)
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO postgres, service_role;
DROP EXTENSION IF EXISTS pg_net;
CREATE EXTENSION pg_net WITH SCHEMA extensions;

-- 2) Lock down SECURITY DEFINER helpers that should never be called from clients.
--    (execute_buy / execute_sell remain callable — intentional RPCs that
--    gate on auth.uid() internally.)
REVOKE EXECUTE ON FUNCTION public.broadcast_trade_to_leagues() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.broadcast_trade_to_leagues() TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) TO service_role;

-- 3) Shared cron secret in Vault
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'cron_shared_secret') THEN
    PERFORM vault.create_secret(encode(gen_random_bytes(32), 'hex'), 'cron_shared_secret');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.get_cron_secret()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, vault
AS $$
  SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_shared_secret'
$$;
REVOKE ALL ON FUNCTION public.get_cron_secret() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_cron_secret() TO service_role;

-- 4) Reschedule cron job so it sends x-cron-secret sourced from Vault
SELECT cron.unschedule('snapshot-prices-15min')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'snapshot-prices-15min');

SELECT cron.schedule(
  'snapshot-prices-15min',
  '*/15 * * * *',
  $cron$
  SELECT extensions.http_post(
    url := 'https://lwmjnnrspntaihxevyxy.supabase.co/functions/v1/snapshot-prices',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_shared_secret')
    ),
    body := '{}'::jsonb
  );
  $cron$
);

-- 5) League banner storage: only the league creator may write objects for their league.
--    Objects are pathed as `<league_id>/<filename>`.
DROP POLICY IF EXISTS "Authenticated can update their league banners" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can upload league banners" ON storage.objects;
DROP POLICY IF EXISTS "Anyone signed in can read league banners" ON storage.objects;

CREATE POLICY "League banners: signed-in read"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'league-banners');

CREATE POLICY "League banners: creator insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'league-banners'
  AND EXISTS (
    SELECT 1 FROM public.leagues l
    WHERE l.id::text = split_part(storage.objects.name, '/', 1)
      AND l.creator_id = (SELECT auth.uid())
  )
);

CREATE POLICY "League banners: creator update"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'league-banners'
  AND EXISTS (
    SELECT 1 FROM public.leagues l
    WHERE l.id::text = split_part(storage.objects.name, '/', 1)
      AND l.creator_id = (SELECT auth.uid())
  )
)
WITH CHECK (
  bucket_id = 'league-banners'
  AND EXISTS (
    SELECT 1 FROM public.leagues l
    WHERE l.id::text = split_part(storage.objects.name, '/', 1)
      AND l.creator_id = (SELECT auth.uid())
  )
);

CREATE POLICY "League banners: creator delete"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'league-banners'
  AND EXISTS (
    SELECT 1 FROM public.leagues l
    WHERE l.id::text = split_part(storage.objects.name, '/', 1)
      AND l.creator_id = (SELECT auth.uid())
  )
);


