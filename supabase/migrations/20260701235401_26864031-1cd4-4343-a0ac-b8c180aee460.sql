-- Pending orders table (replaces localStorage; supports stop-limit, GTC/day, shorts w/ collateral)
CREATE TYPE public.order_kind AS ENUM ('STOP_LOSS','STOP_LIMIT','TAKE_PROFIT','LIMIT_BUY','SHORT');
CREATE TYPE public.order_status AS ENUM ('OPEN','FILLED','CANCELLED','EXPIRED');
CREATE TYPE public.order_tif AS ENUM ('GTC','DAY');

CREATE TABLE public.pending_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  kind public.order_kind NOT NULL,
  status public.order_status NOT NULL DEFAULT 'OPEN',
  trigger_price NUMERIC(12,2) NOT NULL,
  limit_price NUMERIC(12,2),                  -- required for STOP_LIMIT / LIMIT_BUY
  shares INTEGER NOT NULL CHECK (shares > 0),
  time_in_force public.order_tif NOT NULL DEFAULT 'GTC',
  expires_at TIMESTAMPTZ,                     -- set when tif = DAY
  collateral_locked NUMERIC(14,2) DEFAULT 0,  -- for SHORT
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  filled_at TIMESTAMPTZ,
  fill_price NUMERIC(12,2)
);

CREATE INDEX pending_orders_user_idx ON public.pending_orders(user_id, status);
CREATE INDEX pending_orders_player_status_idx ON public.pending_orders(player_id, status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pending_orders TO authenticated;
GRANT ALL ON public.pending_orders TO service_role;

ALTER TABLE public.pending_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own orders"   ON public.pending_orders FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own orders" ON public.pending_orders FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own orders" ON public.pending_orders FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own orders" ON public.pending_orders FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.touch_pending_orders_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER pending_orders_touch BEFORE UPDATE ON public.pending_orders
FOR EACH ROW EXECUTE FUNCTION public.touch_pending_orders_updated_at();