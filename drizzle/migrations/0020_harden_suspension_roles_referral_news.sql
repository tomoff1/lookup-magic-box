CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  ) AND NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = _user_id AND p.banned = true
  );
$function$;

DROP TRIGGER IF EXISTS on_profile_created_bootstrap_admin ON public.profiles;
DROP FUNCTION IF EXISTS public.bootstrap_first_admin();

REVOKE EXECUTE ON FUNCTION public.claim_referral(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_referral(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.public_announcements_feed(_limit integer DEFAULT 30)
RETURNS TABLE(id uuid, title text, message text, cta_label text, cta_url text, variant text, active boolean, created_at timestamp with time zone)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT a.id, a.title, a.message, a.cta_label, a.cta_url, a.variant, a.active, a.created_at
  FROM public.announcements a
  WHERE a.active = true
  ORDER BY a.created_at DESC
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 30), 50));
$function$;

DROP POLICY IF EXISTS search_logs_select_own ON public.search_logs;
CREATE POLICY search_logs_select_own ON public.search_logs
FOR SELECT TO authenticated
USING (
  auth.uid() = user_id
  AND NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.banned = true
  )
);