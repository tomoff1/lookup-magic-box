-- Discord V2 is separate from api_connectors and from Discord V1.
-- No provider credential or provider response is stored in these tables.
CREATE TABLE public.discord_v2_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT false,
  price_credits integer NOT NULL DEFAULT 1 CHECK (price_credits BETWEEN 0 AND 10000),
  charge_empty boolean NOT NULL DEFAULT false,
  requests_per_minute integer NOT NULL DEFAULT 120 CHECK (requests_per_minute BETWEEN 1 AND 600),
  blocked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.discord_v2_settings(id) VALUES (true);

CREATE TABLE public.discord_v2_requests (
  request_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  discord_id text NOT NULL CHECK (discord_id ~ '^[0-9]{15,25}$'),
  state text NOT NULL DEFAULT 'reserved' CHECK (state IN ('reserved', 'succeeded', 'refunded')),
  cost integer NOT NULL CHECK (cost BETWEEN 0 AND 10000),
  charge_empty boolean NOT NULL,
  log_id uuid REFERENCES public.search_logs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '2 minutes'),
  finished_at timestamptz
);
CREATE INDEX discord_v2_requests_recent ON public.discord_v2_requests(created_at DESC);
CREATE INDEX discord_v2_requests_owner_recent ON public.discord_v2_requests(user_id, created_at DESC);
CREATE INDEX discord_v2_requests_pending ON public.discord_v2_requests(expires_at) WHERE state = 'reserved';

ALTER TABLE public.discord_v2_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discord_v2_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.discord_v2_settings, public.discord_v2_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.discord_v2_settings, public.discord_v2_requests TO service_role;

-- All V2 mutations lock the singleton first, then profiles before requests.
-- This also follows profile-deletion FK cascades. The singleton serializes
-- the shared provider budget across app instances, not just tabs.
CREATE FUNCTION public.discord_v2_cleanup()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _request public.discord_v2_requests%ROWTYPE;
  _count integer := 0;
BEGIN
  PERFORM 1 FROM public.discord_v2_settings WHERE id = true FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DISCORD_V2_NOT_CONFIGURED'; END IF;
  FOR _request IN
    SELECT * FROM public.discord_v2_requests
    WHERE (state = 'reserved' AND expires_at <= clock_timestamp())
      OR (state <> 'reserved' AND finished_at < clock_timestamp() - interval '30 days')
    ORDER BY user_id, request_id
  LOOP
    PERFORM 1 FROM auth.users WHERE id = _request.user_id FOR KEY SHARE;
    IF NOT FOUND THEN CONTINUE; END IF;
    -- Do not lock requests before the profile: deleting a profile locks in
    -- the opposite order while cascading to this ledger.
    PERFORM 1 FROM public.profiles WHERE id = _request.user_id FOR UPDATE;
    IF NOT FOUND THEN CONTINUE; END IF;
    IF _request.state = 'reserved' THEN
      UPDATE public.discord_v2_requests SET state = 'refunded', finished_at = clock_timestamp()
        WHERE request_id = _request.request_id AND state = 'reserved' AND expires_at <= clock_timestamp();
      IF FOUND THEN
        UPDATE public.profiles
          SET credits = least(credits::bigint + _request.cost, 2147483647)::integer
          WHERE id = _request.user_id;
        UPDATE public.search_logs SET credits_used = 0, result_count = 0 WHERE id = _request.log_id;
        _count := _count + 1;
      END IF;
    ELSE
      -- Keep only the minimal 30-day idempotency ledger. Existing search-log
      -- retention is unchanged; those logs never contain the Discord ID.
      DELETE FROM public.discord_v2_requests
        WHERE request_id = _request.request_id AND state <> 'reserved'
          AND finished_at < clock_timestamp() - interval '30 days';
    END IF;
  END LOOP;
  RETURN _count;
END $$;

CREATE FUNCTION public.discord_v2_reserve(_user_id uuid, _request_id uuid, _discord_id text, _expected_price integer, _expected_charge_empty boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _settings public.discord_v2_settings%ROWTYPE;
  _profile public.profiles%ROWTYPE;
  _used integer;
  _log uuid;
  _now timestamptz;
BEGIN
  IF _user_id IS NULL OR _request_id IS NULL OR _discord_id IS NULL
     OR _discord_id !~ '^[0-9]{15,25}$' THEN
    RAISE EXCEPTION 'DISCORD_V2_INVALID_REQUEST';
  END IF;
  SELECT * INTO _settings FROM public.discord_v2_settings WHERE id = true FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DISCORD_V2_NOT_CONFIGURED'; END IF;
  PERFORM public.discord_v2_cleanup();
  -- The new search log references auth.users. Lock that parent before any
  -- profile, matching auth-user deletion cascades and avoiding a FK deadlock.
  PERFORM 1 FROM auth.users WHERE id = _user_id FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DISCORD_V2_ACCOUNT_UNAVAILABLE'; END IF;
  _now := clock_timestamp();
  IF NOT _settings.enabled THEN RAISE EXCEPTION 'DISCORD_V2_DISABLED'; END IF;
  IF _expected_price IS DISTINCT FROM _settings.price_credits OR _expected_charge_empty IS DISTINCT FROM _settings.charge_empty THEN
    RAISE EXCEPTION 'DISCORD_V2_PRICE_CHANGED';
  END IF;
  IF _settings.blocked_until > _now THEN RAISE EXCEPTION 'DISCORD_V2_PROVIDER_LIMIT'; END IF;
  IF EXISTS (SELECT 1 FROM public.discord_v2_requests WHERE request_id = _request_id) THEN
    RAISE EXCEPTION 'DISCORD_V2_ALREADY_REQUESTED';
  END IF;

  PERFORM public.refresh_daily_credits(_user_id);
  SELECT * INTO _profile FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND OR _profile.banned THEN RAISE EXCEPTION 'DISCORD_V2_ACCOUNT_UNAVAILABLE'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.member_integrations WHERE user_id = _user_id AND discord_id = _discord_id) THEN
    RAISE EXCEPTION 'DISCORD_V2_ACCOUNT_NOT_LINKED';
  END IF;
  IF _profile.credits < _settings.price_credits THEN RAISE EXCEPTION 'DISCORD_V2_INSUFFICIENT_CREDITS'; END IF;

  SELECT count(*)::integer INTO _used FROM public.search_logs
    WHERE user_id = _user_id
      AND created_at >= date_trunc('day', _now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
  IF _used >= _profile.daily_limit THEN RAISE EXCEPTION 'DISCORD_V2_DAILY_LIMIT'; END IF;
  IF (SELECT count(*) FROM public.discord_v2_requests WHERE created_at > _now - interval '60 seconds') >= _settings.requests_per_minute THEN
    RAISE EXCEPTION 'DISCORD_V2_RATE_LIMIT';
  END IF;
  IF (SELECT count(*) FROM public.discord_v2_requests WHERE user_id = _user_id AND created_at > _now - interval '60 seconds') >= 3 THEN
    RAISE EXCEPTION 'DISCORD_V2_USER_RATE_LIMIT';
  END IF;

  UPDATE public.profiles SET credits = credits - _settings.price_credits WHERE id = _user_id;
  INSERT INTO public.search_logs(user_id, search_type, query, result_count, credits_used, created_at)
    VALUES (_user_id, 'discord_v2', 'Profil Discord autorisé', 0, _settings.price_credits, _now)
    RETURNING id INTO _log;
  INSERT INTO public.discord_v2_requests(request_id, user_id, discord_id, cost, charge_empty, log_id, created_at, expires_at)
    VALUES (_request_id, _user_id, _discord_id, _settings.price_credits, _settings.charge_empty, _log, _now, _now + interval '2 minutes');
  RETURN jsonb_build_object('cost', _settings.price_credits);
END $$;

CREATE FUNCTION public.discord_v2_finish(_user_id uuid, _request_id uuid, _success boolean, _has_result boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  _settings public.discord_v2_settings%ROWTYPE;
  _request public.discord_v2_requests%ROWTYPE;
  _profile public.profiles%ROWTYPE;
  _allowed boolean;
  _charge boolean;
  _credits integer;
BEGIN
  SELECT * INTO _settings FROM public.discord_v2_settings WHERE id = true FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DISCORD_V2_NOT_CONFIGURED'; END IF;
  PERFORM 1 FROM auth.users WHERE id = _user_id FOR KEY SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DISCORD_V2_ACCOUNT_UNAVAILABLE'; END IF;
  SELECT * INTO _profile FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DISCORD_V2_ACCOUNT_UNAVAILABLE'; END IF;
  SELECT * INTO _request FROM public.discord_v2_requests
    WHERE request_id = _request_id AND user_id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DISCORD_V2_REQUEST_NOT_FOUND'; END IF;

  -- A second finalization cannot charge, refund or release a result again.
  IF _request.state <> 'reserved' THEN
    RETURN jsonb_build_object('creditsLeft', _profile.credits,
      'chargedCredits', CASE WHEN _request.state = 'succeeded' THEN _request.cost ELSE 0 END,
      'allowed', false);
  END IF;
  _allowed := coalesce(_success, false) AND _settings.enabled AND NOT _profile.banned
    AND _request.expires_at > clock_timestamp()
    AND EXISTS (SELECT 1 FROM public.member_integrations WHERE user_id = _user_id AND discord_id = _request.discord_id);
  _charge := _allowed AND (coalesce(_has_result, false) OR _request.charge_empty);
  IF NOT _charge THEN
    UPDATE public.profiles SET credits = least(credits::bigint + _request.cost, 2147483647)::integer
      WHERE id = _user_id RETURNING credits INTO _credits;
  ELSE
    _credits := _profile.credits;
  END IF;
  UPDATE public.search_logs SET credits_used = CASE WHEN _charge THEN _request.cost ELSE 0 END,
    result_count = CASE WHEN _allowed AND coalesce(_has_result, false) THEN 1 ELSE 0 END
    WHERE id = _request.log_id;
  UPDATE public.discord_v2_requests
    SET state = CASE WHEN _charge THEN 'succeeded' ELSE 'refunded' END, finished_at = clock_timestamp()
    WHERE request_id = _request_id;
  RETURN jsonb_build_object('creditsLeft', _credits, 'chargedCredits', CASE WHEN _charge THEN _request.cost ELSE 0 END, 'allowed', _allowed);
END $$;

REVOKE ALL ON FUNCTION public.discord_v2_cleanup() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.discord_v2_reserve(uuid, uuid, text, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.discord_v2_finish(uuid, uuid, boolean, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.discord_v2_cleanup() TO service_role;
GRANT EXECUTE ON FUNCTION public.discord_v2_reserve(uuid, uuid, text, integer, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.discord_v2_finish(uuid, uuid, boolean, boolean) TO service_role;
