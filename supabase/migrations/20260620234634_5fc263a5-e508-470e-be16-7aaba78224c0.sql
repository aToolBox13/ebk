-- Banner image on leagues
ALTER TABLE public.leagues ADD COLUMN IF NOT EXISTS banner_url TEXT;

-- League chat / trade-feed messages
CREATE TABLE IF NOT EXISTS public.league_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id UUID NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'chat' CHECK (kind IN ('chat','trade')),
  body TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.league_messages TO authenticated;
GRANT ALL ON public.league_messages TO service_role;

ALTER TABLE public.league_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can read league messages"
  ON public.league_messages FOR SELECT TO authenticated
  USING (public.is_league_member(league_id, auth.uid()));

CREATE POLICY "Members can post chat messages"
  ON public.league_messages FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_league_member(league_id, auth.uid())
    AND kind = 'chat'
  );

CREATE INDEX IF NOT EXISTS league_messages_league_created_idx
  ON public.league_messages(league_id, created_at DESC);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.league_messages;
ALTER TABLE public.league_messages REPLICA IDENTITY FULL;

-- Trigger: fan out every BUY/SELL into the user's leagues as a 'trade' message
CREATE OR REPLACE FUNCTION public.broadcast_trade_to_leagues()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_league_id UUID;
  v_player_name TEXT;
BEGIN
  SELECT name INTO v_player_name FROM public.players WHERE id = NEW.player_id;
  FOR v_league_id IN
    SELECT league_id FROM public.league_members WHERE user_id = NEW.user_id
  LOOP
    INSERT INTO public.league_messages (league_id, user_id, kind, body, meta)
    VALUES (
      v_league_id,
      NEW.user_id,
      'trade',
      NULL,
      jsonb_build_object(
        'type', NEW.type,
        'player_id', NEW.player_id,
        'player_name', v_player_name,
        'shares', NEW.shares,
        'price', NEW.price_per_share,
        'total', NEW.total_cost
      )
    );
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_broadcast_trade ON public.transaction_history;
CREATE TRIGGER trg_broadcast_trade
  AFTER INSERT ON public.transaction_history
  FOR EACH ROW EXECUTE FUNCTION public.broadcast_trade_to_leagues();