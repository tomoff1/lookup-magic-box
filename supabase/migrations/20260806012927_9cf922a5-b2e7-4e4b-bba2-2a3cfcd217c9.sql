CREATE OR REPLACE FUNCTION public.admin_update_profile(_user_id uuid, _credits integer DEFAULT NULL::integer, _banned boolean DEFAULT NULL::boolean, _daily_limit integer DEFAULT NULL::integer, _plan text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
BEGIN
  -- Appel au nom d'un utilisateur connecté : rôle admin obligatoire.
  -- Appel interne serveur (service_role, pas de auth.uid()) : autorisé,
  -- la vérification du rôle admin est faite côté serveur avant l'appel.
  IF auth.uid() IS NOT NULL AND NOT private.has_role(auth.uid(), 'admin'::public.app_role) THEN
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
$function$;

REVOKE EXECUTE ON FUNCTION public.admin_update_profile(uuid, integer, boolean, integer, text) FROM authenticated, anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(uuid, integer, boolean, integer, text) TO service_role;