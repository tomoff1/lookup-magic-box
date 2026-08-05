CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.credits IS DISTINCT FROM OLD.credits
     OR NEW.banned IS DISTINCT FROM OLD.banned
     OR NEW.daily_limit IS DISTINCT FROM OLD.daily_limit
     OR NEW.plan IS DISTINCT FROM OLD.plan
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Modification de champ protégé interdite';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_profile_sensitive_fields() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.protect_profile_sensitive_fields() TO service_role;

DROP TRIGGER IF EXISTS protect_profile_sensitive_fields_trigger ON public.profiles;
CREATE TRIGGER protect_profile_sensitive_fields_trigger
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_sensitive_fields();

CREATE POLICY "user_roles_insert_admin"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "user_roles_update_admin"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "user_roles_delete_admin"
ON public.user_roles
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.consume_lookup_credit(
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
  _user_id uuid := auth.uid();
  _profile public.profiles%ROWTYPE;
  _used_today integer;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Authentification requise';
  END IF;
  IF length(trim(_query)) < 2 OR length(_query) > 200 THEN
    RAISE EXCEPTION 'Requête invalide';
  END IF;
  IF _result_count < 0 OR _result_count > 10000 THEN
    RAISE EXCEPTION 'Nombre de résultats invalide';
  END IF;

  SELECT * INTO _profile
  FROM public.profiles
  WHERE id = _user_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Profil introuvable'; END IF;
  IF _profile.banned THEN RAISE EXCEPTION 'Votre compte est suspendu'; END IF;
  IF _profile.credits < 1 THEN RAISE EXCEPTION 'Crédits épuisés'; END IF;

  SELECT count(*)::integer INTO _used_today
  FROM public.search_logs
  WHERE user_id = _user_id
    AND created_at >= date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';

  IF _used_today >= _profile.daily_limit THEN
    RAISE EXCEPTION 'Quota journalier atteint';
  END IF;

  UPDATE public.profiles
  SET credits = credits - 1
  WHERE id = _user_id;

  INSERT INTO public.search_logs(user_id, search_type, query, result_count, credits_used)
  VALUES (_user_id, left(_search_type, 40), trim(_query), _result_count, 1);

  RETURN QUERY SELECT
    _profile.credits - 1,
    _profile.daily_limit,
    greatest(0, _profile.daily_limit - (_used_today + 1));
END;
$$;

REVOKE ALL ON FUNCTION public.consume_lookup_credit(text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_lookup_credit(text, text, integer) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.bootstrap_first_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_first_admin() TO service_role;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_updated_at() TO service_role;