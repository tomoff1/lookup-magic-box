ALTER TABLE public.payment_settings
  ADD COLUMN IF NOT EXISTS discord_guard_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS discord_guard_min_age_days integer NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS discord_guard_channel_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS discord_guard_last_check_at timestamptz,
  ADD COLUMN IF NOT EXISTS discord_guard_last_error text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.discord_new_account_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id text NOT NULL,
  discord_user_id text NOT NULL,
  username text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  account_created_at timestamptz NOT NULL,
  joined_at timestamptz NOT NULL,
  account_age_hours integer NOT NULL,
  notified_telegram boolean NOT NULL DEFAULT false,
  notified_discord boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guild_id, discord_user_id)
);

CREATE INDEX IF NOT EXISTS idx_discord_new_account_alerts_created_at
  ON public.discord_new_account_alerts (created_at DESC);

GRANT SELECT ON public.discord_new_account_alerts TO authenticated;
GRANT ALL ON public.discord_new_account_alerts TO service_role;

ALTER TABLE public.discord_new_account_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view discord new account alerts" ON public.discord_new_account_alerts;
CREATE POLICY "Admins can view discord new account alerts"
  ON public.discord_new_account_alerts
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));