-- 1. Dossiers sauvegardés
CREATE TABLE public.saved_dossiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  search_type text NOT NULL,
  query text NOT NULL,
  result_count integer NOT NULL DEFAULT 0,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_dossiers TO authenticated;
GRANT ALL ON public.saved_dossiers TO service_role;

ALTER TABLE public.saved_dossiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY saved_dossiers_select_own ON public.saved_dossiers
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY saved_dossiers_insert_own ON public.saved_dossiers
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY saved_dossiers_update_own ON public.saved_dossiers
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY saved_dossiers_delete_own ON public.saved_dossiers
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY saved_dossiers_select_admin ON public.saved_dossiers
  FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TRIGGER saved_dossiers_updated_at
  BEFORE UPDATE ON public.saved_dossiers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX saved_dossiers_user_created_idx ON public.saved_dossiers (user_id, created_at DESC);

-- 2. Journal anti-force-brute
CREATE TABLE public.login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL,
  success boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.login_attempts TO authenticated;
GRANT ALL ON public.login_attempts TO service_role;

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY login_attempts_select_admin ON public.login_attempts
  FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::public.app_role));

CREATE INDEX login_attempts_identifier_idx ON public.login_attempts (identifier, created_at DESC);

-- 3. Vérification/enregistrement des tentatives (appelée côté serveur uniquement)
CREATE OR REPLACE FUNCTION public.register_login_attempt(_identifier text, _success boolean)
RETURNS TABLE(blocked boolean, remaining integer, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _key text;
  _fails integer;
  _oldest timestamptz;
  _max integer := 8;
BEGIN
  _key := lower(left(coalesce(trim(_identifier), ''), 200));
  IF _key = '' THEN RAISE EXCEPTION 'Identifiant requis'; END IF;

  DELETE FROM public.login_attempts WHERE created_at < now() - interval '24 hours';

  IF _success THEN
    DELETE FROM public.login_attempts WHERE identifier = _key;
    INSERT INTO public.login_attempts(identifier, success) VALUES (_key, true);
    RETURN QUERY SELECT false, _max, 0;
    RETURN;
  END IF;

  INSERT INTO public.login_attempts(identifier, success) VALUES (_key, false);

  SELECT count(*)::integer, min(created_at) INTO _fails, _oldest
  FROM public.login_attempts
  WHERE identifier = _key AND success = false AND created_at > now() - interval '15 minutes';

  RETURN QUERY SELECT
    _fails >= _max,
    greatest(0, _max - _fails),
    CASE WHEN _fails >= _max
      THEN greatest(1, 900 - extract(epoch FROM (now() - _oldest))::integer)
      ELSE 0 END;
END;
$$;

REVOKE ALL ON FUNCTION public.register_login_attempt(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_login_attempt(text, boolean) TO service_role;