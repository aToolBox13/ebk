CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.is_league_member(_league_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.league_members
    WHERE league_id = _league_id AND user_id = _user_id
  )
$$;

GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_league_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_league_member(uuid, uuid) TO service_role;

DROP POLICY IF EXISTS "League members visible to fellow members" ON public.league_members;
CREATE POLICY "League members visible to fellow members"
ON public.league_members
FOR SELECT
TO authenticated
USING (private.is_league_member(league_id, auth.uid()));

DROP POLICY IF EXISTS "Members can read league messages" ON public.league_messages;
CREATE POLICY "Members can read league messages"
ON public.league_messages
FOR SELECT
TO authenticated
USING (private.is_league_member(league_id, auth.uid()));

DROP POLICY IF EXISTS "Members can post chat messages" ON public.league_messages;
CREATE POLICY "Members can post chat messages"
ON public.league_messages
FOR INSERT
TO authenticated
WITH CHECK ((user_id = auth.uid()) AND private.is_league_member(league_id, auth.uid()) AND (kind = 'chat'::text));

DROP POLICY IF EXISTS "Leagues visible to members or creator" ON public.leagues;
CREATE POLICY "Leagues visible to members or creator"
ON public.leagues
FOR SELECT
TO authenticated
USING ((creator_id = auth.uid()) OR private.is_league_member(id, auth.uid()));

REVOKE EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_league_member(uuid, uuid) FROM authenticated;