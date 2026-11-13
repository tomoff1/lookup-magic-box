CREATE TABLE public.telegram_users (
  telegram_id bigint PRIMARY KEY,
  username text,
  first_name text,
  credits integer NOT NULL DEFAULT 25,
  daily_credits integer NOT NULL DEFAULT 25,
  last_reset date NOT NULL DEFAULT current_date,
  banned boolean NOT NULL DEFAULT false,
  is_admin boolean NOT NULL DEFAULT false,
  pending_type text,
  total_searches integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.telegram_users TO service_role;
GRANT SELECT ON public.telegram_users TO authenticated;
ALTER TABLE public.telegram_users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read telegram users" ON public.telegram_users FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.telegram_updates (
  update_id bigint PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.telegram_updates TO service_role;
ALTER TABLE public.telegram_updates ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.telegram_search_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL,
  search_type text NOT NULL,
  query text NOT NULL,
  result_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.telegram_search_logs TO service_role;
GRANT SELECT ON public.telegram_search_logs TO authenticated;
ALTER TABLE public.telegram_search_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read telegram logs" ON public.telegram_search_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_tg_logs_created ON public.telegram_search_logs (created_at DESC);

CREATE OR REPLACE FUNCTION public.tg_consume_credit(_tid bigint)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE left_credits integer;
BEGIN
  UPDATE public.telegram_users SET credits = daily_credits, last_reset = current_date
   WHERE telegram_id = _tid AND last_reset < current_date;
  UPDATE public.telegram_users SET credits = credits - 1, total_searches = total_searches + 1
   WHERE telegram_id = _tid AND credits > 0 AND NOT banned
   RETURNING credits INTO left_credits;
  RETURN coalesce(left_credits, -1);
END $$;
REVOKE ALL ON FUNCTION public.tg_consume_credit(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tg_consume_credit(bigint) TO service_role;