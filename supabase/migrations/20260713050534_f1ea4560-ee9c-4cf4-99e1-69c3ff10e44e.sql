DO $$
DECLARE
  v_secret TEXT;
  v_url TEXT;
BEGIN
  SELECT public.get_cron_secret() INTO v_secret;
  SELECT 'https://' || current_setting('app.settings.project_ref', true) || '.supabase.co/functions/v1/seed-players' INTO v_url;
  PERFORM net.http_post(
    url := 'https://lwmjnnrspntaihxevyxy.supabase.co/functions/v1/seed-players',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
END$$;