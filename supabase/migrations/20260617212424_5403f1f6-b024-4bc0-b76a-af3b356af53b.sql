
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove any previous schedule with the same name
SELECT cron.unschedule('snapshot-prices-15min') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'snapshot-prices-15min');

SELECT cron.schedule(
  'snapshot-prices-15min',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://lwmjnnrspntaihxevyxy.supabase.co/functions/v1/snapshot-prices',
    headers := '{"Content-Type":"application/json","apikey":"sb_publishable_5rr58aCE7wEdH1M8cLjwOw_1KAW-vGF","Authorization":"Bearer sb_publishable_5rr58aCE7wEdH1M8cLjwOw_1KAW-vGF"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
