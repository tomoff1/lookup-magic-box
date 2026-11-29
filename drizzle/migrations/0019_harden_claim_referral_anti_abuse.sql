CREATE OR REPLACE FUNCTION public.claim_referral(_referred_id uuid, _code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _referrer_id uuid;
  _inserted uuid;
  _referred_email text;
  _confirmed_at timestamptz;
  _refs_24h integer;
  _refs_total integer;
BEGIN
  IF _referred_id IS NULL OR length(trim(coalesce(_code, ''))) < 4 THEN
    RETURN false;
  END IF;

  -- Vérifier que le filleul n'est pas banni et dispose d'un vrai e-mail confirmé
  SELECT p.email INTO _referred_email
  FROM public.profiles p
  WHERE p.id = _referred_id AND NOT p.banned;

  IF NOT FOUND OR _referred_email IS NULL OR _referred_email = '' OR lower(_referred_email) LIKE '%@lookupdb.local' THEN
    RETURN false;
  END IF;

  SELECT u.email_confirmed_at INTO _confirmed_at
  FROM auth.users u
  WHERE u.id = _referred_id;

  IF _confirmed_at IS NULL THEN
    RETURN false;
  END IF;

  -- Verrouiller le profil du parrain pour éviter les abus concurrents
  SELECT id INTO _referrer_id
  FROM public.profiles
  WHERE upper(referral_code) = upper(trim(_code)) AND NOT banned
  LIMIT 1
  FOR UPDATE;

  IF _referrer_id IS NULL OR _referrer_id = _referred_id THEN
    RETURN false;
  END IF;

  -- Plafonds anti-farm : max 5 parrainages / 24h et 25 au total par parrain
  SELECT count(*)::integer INTO _refs_24h
  FROM public.referrals
  WHERE referrer_id = _referrer_id
    AND created_at >= now() - interval '24 hours';

  IF _refs_24h >= 5 THEN
    RETURN false;
  END IF;

  SELECT count(*)::integer INTO _refs_total
  FROM public.referrals
  WHERE referrer_id = _referrer_id;

  IF _refs_total >= 25 THEN
    RETURN false;
  END IF;

  INSERT INTO public.referrals (referrer_id, referred_id, referrer_bonus, referred_bonus)
  VALUES (_referrer_id, _referred_id, 15, 10)
  ON CONFLICT (referred_id) DO NOTHING
  RETURNING id INTO _inserted;

  IF _inserted IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.profiles SET credits = least(credits::bigint + 15, 2147483647)::integer WHERE id = _referrer_id;
  UPDATE public.profiles SET credits = least(credits::bigint + 10, 2147483647)::integer WHERE id = _referred_id;

  RETURN true;
END;
$function$;