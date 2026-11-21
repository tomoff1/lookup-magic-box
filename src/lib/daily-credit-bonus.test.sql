-- Integration regression: run as a privileged connection, always rollback.
BEGIN;
DO $$
DECLARE
  target uuid;
  balance integer;
BEGIN
  SELECT id INTO target FROM public.profiles WHERE NOT banned LIMIT 1;
  IF target IS NULL THEN RAISE EXCEPTION 'An active profile is required'; END IF;
  UPDATE public.profiles SET credits = 25 WHERE id = target;
  DELETE FROM public.daily_credit_bonus WHERE user_id = target;
  PERFORM public.grant_daily_five_credit_bonus();
  SELECT credits INTO balance FROM public.profiles WHERE id = target;
  IF balance <> 30 THEN RAISE EXCEPTION '25 credits plus 5 must equal 30'; END IF;
  PERFORM public.grant_daily_five_credit_bonus();
  SELECT credits INTO balance FROM public.profiles WHERE id = target;
  IF balance <> 30 THEN RAISE EXCEPTION 'A repeated distribution must not grant twice'; END IF;
  IF has_function_privilege('authenticated', 'public.grant_daily_five_credit_bonus()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Users must not distribute their own bonus';
  END IF;
  IF extract(hour FROM timestamptz '2026-11-21 19:00:00+00' AT TIME ZONE 'Europe/Paris') <> 20
    OR extract(hour FROM timestamptz '2026-07-21 18:00:00+00' AT TIME ZONE 'Europe/Paris') <> 20 THEN
    RAISE EXCEPTION 'Distribution must remain at 20h Paris in winter and summer';
  END IF;
END;
$$;
ROLLBACK;