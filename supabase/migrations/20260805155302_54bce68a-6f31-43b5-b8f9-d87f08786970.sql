ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS daily_limit integer NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'decouverte';