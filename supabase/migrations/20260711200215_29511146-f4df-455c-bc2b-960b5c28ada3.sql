-- Remove previous schedule with same name if it exists.
DO $$
DECLARE jid BIGINT;
BEGIN
  SELECT jobid INTO jid FROM cron.job WHERE jobname = 'daily-pipeline';
  IF jid IS NOT NULL THEN PERFORM cron.unschedule(jid); END IF;
END $$;

-- Schedule the chained daily pipeline: 06:00 UTC = 10 PM PST.
SELECT cron.schedule(
  'daily-pipeline',
  '0 6 * * *',
  $cron$
  SELECT net.http_post(
    url := 'https://lwmjnnrspntaihxevyxy.supabase.co/functions/v1/daily-pipeline',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'cron_shared_secret')
    ),
    body := '{}'::jsonb
  ) AS request_id;
  $cron$
);