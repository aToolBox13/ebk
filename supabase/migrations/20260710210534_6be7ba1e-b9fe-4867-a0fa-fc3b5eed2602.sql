SELECT cron.unschedule('snapshot-prices-hourly') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'snapshot-prices-hourly');
SELECT cron.schedule(
  'snapshot-prices-hourly',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://lwmjnnrspntaihxevyxy.supabase.co/functions/v1/snapshot-prices',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_shared_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
-- Kick off immediately so 1D chart has data now
SELECT net.http_post(
  url := 'https://lwmjnnrspntaihxevyxy.supabase.co/functions/v1/snapshot-prices',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_shared_secret')
  ),
  body := '{}'::jsonb
);