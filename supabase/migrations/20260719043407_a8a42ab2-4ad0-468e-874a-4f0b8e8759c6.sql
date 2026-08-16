
CREATE OR REPLACE FUNCTION public.join_league_by_code(p_code TEXT)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_league public.leagues%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO v_league FROM public.leagues WHERE upper(code) = upper(TRIM(p_code)) LIMIT 1;
  IF v_league.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;
  INSERT INTO public.league_members(league_id, user_id)
  VALUES (v_league.id, v_user)
  ON CONFLICT DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'league_id', v_league.id, 'name', v_league.name);
END;
$$;

REVOKE ALL ON FUNCTION public.join_league_by_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_league_by_code(TEXT) TO authenticated;
