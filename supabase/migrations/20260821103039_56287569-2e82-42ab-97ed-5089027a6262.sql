ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_credit_reset date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date;

CREATE OR REPLACE FUNCTION public.plan_daily_credits(_plan text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE _plan
    WHEN 'starter' THEN 100
    WHEN 'pro' THEN 300
    WHEN 'illimite' THEN 100000
    ELSE 25
  END;
$$;

REVOKE ALL ON FUNCTION public.plan_daily_credits(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.plan_daily_credits(text) TO service_role;

CREATE OR REPLACE FUNCTION public.refresh_daily_credits(_user_id uuid)
RETURNS TABLE(credits integer, daily_limit integer, plan text, reset boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _p public.profiles%ROWTYPE;
  _today date := (now() AT TIME ZONE 'UTC')::date;
  _grant integer;
  _did boolean := false;
BEGIN
  SELECT * INTO _p FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;

  IF _p.last_credit_reset < _today THEN
    _grant := public.plan_daily_credits(_p.plan);
    UPDATE public.profiles
      SET credits = GREATEST(_p.credits, _grant),
          last_credit_reset = _today
      WHERE id = _user_id
      RETURNING * INTO _p;
    _did := true;
  END IF;

  RETURN QUERY SELECT _p.credits, _p.daily_limit, _p.plan, _did;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_daily_credits(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_daily_credits(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.consume_lookup_credit(_user_id uuid, _search_type text, _query text, _result_count integer)
 RETURNS TABLE(credits_left integer, daily_limit integer, daily_left integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _profile public.profiles%ROWTYPE;
  _used_today integer;
  _today date := (now() AT TIME ZONE 'UTC')::date;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Identité requise'; END IF;
  IF length(trim(_query)) < 2 OR length(_query) > 200 THEN RAISE EXCEPTION 'Requête invalide'; END IF;
  IF _result_count < 0 OR _result_count > 10000 THEN RAISE EXCEPTION 'Nombre de résultats invalide'; END IF;

  SELECT * INTO _profile FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;
  IF _profile.banned THEN RAISE EXCEPTION 'Votre compte est suspendu'; END IF;

  IF _profile.last_credit_reset < _today THEN
    UPDATE public.profiles
      SET credits = GREATEST(_profile.credits, public.plan_daily_credits(_profile.plan)),
          last_credit_reset = _today
      WHERE id = _user_id
      RETURNING * INTO _profile;
  END IF;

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
$function$;

-- Recharge immédiate pour les comptes bloqués depuis hier ou avant
UPDATE public.profiles
SET credits = GREATEST(credits, public.plan_daily_credits(plan)),
    last_credit_reset = (now() AT TIME ZONE 'UTC')::date
WHERE last_credit_reset < (now() AT TIME ZONE 'UTC')::date OR credits < 1;