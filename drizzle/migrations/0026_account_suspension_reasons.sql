CREATE TABLE public.account_suspensions (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
 suspended_at timestamptz NOT NULL DEFAULT now(),
 lifted_at timestamptz
);
GRANT SELECT ON public.account_suspensions TO authenticated;
GRANT ALL ON public.account_suspensions TO service_role;
ALTER TABLE public.account_suspensions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active admins read suspension reasons" ON public.account_suspensions FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE FUNCTION public.admin_set_account_suspension(_actor uuid, _user_id uuid, _banned boolean, _reason text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT public.has_role(_actor, 'admin') THEN RAISE EXCEPTION 'Accès refusé.'; END IF;
 IF _banned AND _actor = _user_id THEN RAISE EXCEPTION 'Vous ne pouvez pas suspendre votre propre compte.'; END IF;
 IF _banned AND (_reason IS NULL OR length(btrim(_reason)) NOT BETWEEN 1 AND 500) THEN RAISE EXCEPTION 'Indique un motif de 1 à 500 caractères.'; END IF;
 UPDATE public.profiles SET banned = _banned WHERE id = _user_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Compte introuvable.'; END IF;
 IF _banned THEN
  INSERT INTO public.account_suspensions(user_id, reason, suspended_at, lifted_at) VALUES (_user_id, btrim(_reason), now(), NULL)
  ON CONFLICT (user_id) DO UPDATE SET reason = EXCLUDED.reason, suspended_at = EXCLUDED.suspended_at, lifted_at = NULL;
 ELSE
  UPDATE public.account_suspensions SET lifted_at = now() WHERE user_id = _user_id AND lifted_at IS NULL;
 END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_account_suspension(uuid,uuid,boolean,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_account_suspension(uuid,uuid,boolean,text) TO service_role;