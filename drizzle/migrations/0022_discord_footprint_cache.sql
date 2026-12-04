CREATE TABLE public.discord_footprint_cache (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  discord_id text NOT NULL,
  payload jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.discord_footprint_cache FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.discord_footprint_cache TO service_role;
ALTER TABLE public.discord_footprint_cache ENABLE ROW LEVEL SECURITY;