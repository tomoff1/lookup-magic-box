-- 1) Column-level privileges on profiles: users may only update display_name
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

-- Keep admin management working through a dedicated security definer function
CREATE OR REPLACE FUNCTION public.admin_update_profile(
  _user_id uuid,
  _credits integer DEFAULT NULL,
  _banned boolean DEFAULT NULL,
  _daily_limit integer DEFAULT NULL,
  _plan text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private'
AS $$
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;
  IF _credits IS NOT NULL AND (_credits < 0 OR _credits > 1000000) THEN
    RAISE EXCEPTION 'Valeur de crédits invalide';
  END IF;
  IF _daily_limit IS NOT NULL AND (_daily_limit < 0 OR _daily_limit > 100000) THEN
    RAISE EXCEPTION 'Limite journalière invalide';
  END IF;
  IF _plan IS NOT NULL AND _plan NOT IN ('decouverte','starter','pro','illimite') THEN
    RAISE EXCEPTION 'Offre invalide';
  END IF;

  UPDATE public.profiles
  SET credits = COALESCE(_credits, credits),
      banned = COALESCE(_banned, banned),
      daily_limit = COALESCE(_daily_limit, daily_limit),
      plan = COALESCE(_plan, plan)
  WHERE id = _user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_profile(uuid, integer, boolean, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(uuid, integer, boolean, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(uuid, integer, boolean, integer, text) TO service_role;

-- 2) search_logs: writes only via the security definer credit function
REVOKE INSERT, UPDATE, DELETE ON public.search_logs FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.search_logs FROM anon;
GRANT SELECT ON public.search_logs TO authenticated;
GRANT ALL ON public.search_logs TO service_role;