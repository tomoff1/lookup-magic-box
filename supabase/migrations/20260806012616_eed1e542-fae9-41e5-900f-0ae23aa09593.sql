ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_key ON public.profiles (lower(username));

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _username text;
BEGIN
  _username := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'username', '')), '');
  IF _username IS NULL THEN
    _username := split_part(COALESCE(NEW.email, 'agent'), '@', 1);
  END IF;

  INSERT INTO public.profiles (id, email, display_name, username)
  VALUES (
    NEW.id,
    CASE WHEN COALESCE(NEW.email, '') LIKE '%@lookupdb.local' THEN NULL ELSE NEW.email END,
    COALESCE(NEW.raw_user_meta_data->>'display_name', _username),
    _username
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user')
  ON CONFLICT (user_id, role) DO NOTHING;
  RETURN NEW;
END; $function$;

CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR private.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.username IS DISTINCT FROM OLD.username
     OR NEW.credits IS DISTINCT FROM OLD.credits
     OR NEW.banned IS DISTINCT FROM OLD.banned
     OR NEW.daily_limit IS DISTINCT FROM OLD.daily_limit
     OR NEW.plan IS DISTINCT FROM OLD.plan
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Modification de champ protégé interdite';
  END IF;
  RETURN NEW;
END;
$function$;