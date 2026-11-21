CREATE TABLE public.daily_credit_bonus (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_bonus_day date NOT NULL
);
GRANT ALL ON public.daily_credit_bonus TO service_role;
ALTER TABLE public.daily_credit_bonus ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.grant_daily_five_credit_bonus()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  granted integer;
  bonus_day date := (now() AT TIME ZONE 'Europe/Paris')::date;
BEGIN
  WITH recipients AS (
    INSERT INTO public.daily_credit_bonus(user_id, last_bonus_day)
    SELECT id, bonus_day FROM public.profiles WHERE NOT banned
    ON CONFLICT (user_id) DO UPDATE
      SET last_bonus_day = EXCLUDED.last_bonus_day
      WHERE daily_credit_bonus.last_bonus_day < EXCLUDED.last_bonus_day
    RETURNING user_id
  ), credited AS (
    UPDATE public.profiles p
    SET credits = least(p.credits::bigint + 5, 2147483647)::integer
    FROM recipients r WHERE p.id = r.user_id
    RETURNING p.id
  )
  SELECT count(*)::integer INTO granted FROM credited;
  RETURN granted;
END;
$$;
REVOKE ALL ON FUNCTION public.grant_daily_five_credit_bonus() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_daily_five_credit_bonus() TO service_role;