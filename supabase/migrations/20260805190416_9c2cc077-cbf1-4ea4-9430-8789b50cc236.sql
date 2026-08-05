DROP FUNCTION IF EXISTS public.consume_lookup_credit(text, text, integer);

CREATE OR REPLACE FUNCTION public.consume_lookup_credit(
  _user_id uuid,
  _search_type text,
  _query text,
  _result_count integer
)
RETURNS TABLE(credits_left integer, daily_limit integer, daily_left integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _profile public.profiles%ROWTYPE;
  _used_today integer;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Identité requise'; END IF;
  IF length(trim(_query)) < 2 OR length(_query) > 200 THEN RAISE EXCEPTION 'Requête invalide'; END IF;
  IF _result_count < 0 OR _result_count > 10000 THEN RAISE EXCEPTION 'Nombre de résultats invalide'; END IF;

  SELECT * INTO _profile FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;
  IF _profile.banned THEN RAISE EXCEPTION 'Votre compte est suspendu'; END IF;
  IF _profile.credits < 1 THEN RAISE EXCEPTION 'Crédits épuisés'; END IF;

  SELECT count(*)::integer INTO _used_today
  FROM public.search_logs
  WHERE user_id = _user_id
    AND created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';

  IF _used_today >= _profile.daily_limit THEN RAISE EXCEPTION 'Quota journalier atteint'; END IF;

  UPDATE public.profiles SET credits = credits - 1 WHERE id = _user_id;
  INSERT INTO public.search_logs(user_id, search_type, query, result_count, credits_used)
  VALUES (_user_id, left(_search_type, 40), trim(_query), _result_count, 1);

  RETURN QUERY SELECT _profile.credits - 1, _profile.daily_limit,
    greatest(0, _profile.daily_limit - (_used_today + 1));
END;
$$;

REVOKE ALL ON FUNCTION public.consume_lookup_credit(uuid, text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_lookup_credit(uuid, text, text, integer) TO service_role;