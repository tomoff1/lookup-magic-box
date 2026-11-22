CREATE TABLE IF NOT EXISTS public.user_loyalty (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  favorite_modules text[] NOT NULL DEFAULT '{}'::text[],
  current_streak integer NOT NULL DEFAULT 0,
  best_streak integer NOT NULL DEFAULT 0,
  last_checkin_day date,
  total_streak_bonus integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.user_loyalty TO authenticated;
GRANT ALL ON public.user_loyalty TO service_role;

ALTER TABLE public.user_loyalty ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_loyalty_select_own" ON public.user_loyalty;
CREATE POLICY "user_loyalty_select_own"
  ON public.user_loyalty
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "user_loyalty_select_admin" ON public.user_loyalty;
CREATE POLICY "user_loyalty_select_admin"
  ON public.user_loyalty
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.set_favorite_modules(_modules text[])
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _clean text[];
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise';
  END IF;

  SELECT COALESCE(array_agg(m ORDER BY ord), '{}'::text[])
  INTO _clean
  FROM (
    SELECT DISTINCT ON (val) val AS m, ord
    FROM unnest(COALESCE(_modules, '{}'::text[])) WITH ORDINALITY AS t(val, ord)
    WHERE val IS NOT NULL
      AND length(trim(val)) BETWEEN 1 AND 40
    ORDER BY val, ord
  ) dedup
  LIMIT 12;

  INSERT INTO public.user_loyalty (user_id, favorite_modules, updated_at)
  VALUES (_uid, _clean, now())
  ON CONFLICT (user_id)
  DO UPDATE SET favorite_modules = EXCLUDED.favorite_modules, updated_at = now();

  RETURN _clean;
END;
$$;

REVOKE ALL ON FUNCTION public.set_favorite_modules(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_favorite_modules(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_favorite_modules(text[]) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_daily_streak()
RETURNS TABLE(
  already_claimed boolean,
  current_streak integer,
  best_streak integer,
  bonus_awarded integer,
  total_streak_bonus integer,
  credits_after integer,
  checkin_day date
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _today date := (now() AT TIME ZONE 'Europe/Paris')::date;
  _row public.user_loyalty%ROWTYPE;
  _next_streak integer;
  _next_best integer;
  _bonus integer;
  _credits integer;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Authentification requise';
  END IF;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = _uid AND banned = true) THEN
    RAISE EXCEPTION 'Compte suspendu';
  END IF;

  INSERT INTO public.user_loyalty (user_id)
  VALUES (_uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO _row
  FROM public.user_loyalty
  WHERE user_id = _uid
  FOR UPDATE;

  IF _row.last_checkin_day = _today THEN
    SELECT p.credits INTO _credits FROM public.profiles p WHERE p.id = _uid;
    RETURN QUERY SELECT
      true,
      _row.current_streak,
      _row.best_streak,
      0,
      _row.total_streak_bonus,
      COALESCE(_credits, 0),
      _today;
    RETURN;
  END IF;

  IF _row.last_checkin_day = (_today - 1) THEN
    _next_streak := _row.current_streak + 1;
  ELSE
    _next_streak := 1;
  END IF;

  _next_best := GREATEST(_row.best_streak, _next_streak);

  _bonus := CASE
    WHEN _next_streak = 3 THEN 3
    WHEN _next_streak = 7 THEN 5
    WHEN _next_streak = 14 THEN 10
    WHEN _next_streak = 30 THEN 20
    WHEN _next_streak > 30 AND (_next_streak % 7 = 0) THEN 5
    ELSE 1
  END;

  UPDATE public.user_loyalty
  SET
    current_streak = _next_streak,
    best_streak = _next_best,
    last_checkin_day = _today,
    total_streak_bonus = _row.total_streak_bonus + _bonus,
    updated_at = now()
  WHERE user_id = _uid;

  UPDATE public.profiles
  SET credits = credits + _bonus, updated_at = now()
  WHERE id = _uid
  RETURNING credits INTO _credits;

  RETURN QUERY SELECT
    false,
    _next_streak,
    _next_best,
    _bonus,
    _row.total_streak_bonus + _bonus,
    COALESCE(_credits, 0),
    _today;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_daily_streak() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_daily_streak() TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_daily_streak() TO service_role;

CREATE OR REPLACE FUNCTION public.public_weekly_leaderboard(_limit integer DEFAULT 20)
RETURNS TABLE(
  rank integer,
  handle text,
  weekly_searches integer,
  total_searches integer,
  best_streak integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH weekly AS (
    SELECT sl.user_id, count(*)::integer AS w_count
    FROM public.search_logs sl
    WHERE sl.created_at >= now() - interval '7 days'
    GROUP BY sl.user_id
  ),
  all_time AS (
    SELECT sl.user_id, count(*)::integer AS t_count
    FROM public.search_logs sl
    GROUP BY sl.user_id
  ),
  ranked AS (
    SELECT
      w.user_id,
      w.w_count,
      COALESCE(a.t_count, w.w_count) AS t_count,
      COALESCE(ul.best_streak, 0) AS b_streak,
      COALESCE(
        NULLIF(trim(split_part(COALESCE(p.username, ''), '@', 1)), ''),
        NULLIF(trim(split_part(COALESCE(p.display_name, ''), '@', 1)), ''),
        'Analyste #' || left(p.id::text, 4)
      ) AS clean_handle
    FROM weekly w
    JOIN public.profiles p ON p.id = w.user_id AND p.banned = false
    LEFT JOIN all_time a ON a.user_id = w.user_id
    LEFT JOIN public.user_loyalty ul ON ul.user_id = w.user_id
    ORDER BY w.w_count DESC, t_count DESC, p.created_at ASC
    LIMIT GREATEST(1, LEAST(COALESCE(_limit, 20), 50))
  )
  SELECT
    row_number() OVER (ORDER BY w_count DESC, t_count DESC)::integer AS rank,
    clean_handle AS handle,
    w_count AS weekly_searches,
    t_count AS total_searches,
    b_streak AS best_streak
  FROM ranked;
$$;

REVOKE ALL ON FUNCTION public.public_weekly_leaderboard(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_weekly_leaderboard(integer) TO anon;
GRANT EXECUTE ON FUNCTION public.public_weekly_leaderboard(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.public_weekly_leaderboard(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.public_announcements_feed(_limit integer DEFAULT 30)
RETURNS TABLE(
  id uuid,
  title text,
  message text,
  cta_label text,
  cta_url text,
  variant text,
  active boolean,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    a.id,
    a.title,
    a.message,
    a.cta_label,
    a.cta_url,
    a.variant,
    a.active,
    a.created_at
  FROM public.announcements a
  ORDER BY a.created_at DESC
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 30), 50));
$$;

REVOKE ALL ON FUNCTION public.public_announcements_feed(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_announcements_feed(integer) TO anon;
GRANT EXECUTE ON FUNCTION public.public_announcements_feed(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.public_announcements_feed(integer) TO service_role;