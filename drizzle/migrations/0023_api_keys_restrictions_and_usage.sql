ALTER TABLE public.api_keys
  ADD COLUMN IF NOT EXISTS allowed_types text[],
  ADD COLUMN IF NOT EXISTS allowed_ips text[],
  ADD COLUMN IF NOT EXISTS rate_per_minute integer NOT NULL DEFAULT 60;
ALTER TABLE public.api_keys ADD CONSTRAINT api_keys_rate_per_minute_range CHECK (rate_per_minute BETWEEN 1 AND 600);

CREATE TABLE public.api_key_usage (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  search_type text,
  status smallint NOT NULL,
  code text NOT NULL,
  result_count integer NOT NULL DEFAULT 0,
  duration_ms integer NOT NULL DEFAULT 0
);
CREATE INDEX api_key_usage_key_created_idx ON public.api_key_usage (key_id, created_at DESC);
GRANT SELECT ON public.api_key_usage TO authenticated;
GRANT ALL ON public.api_key_usage TO service_role;
ALTER TABLE public.api_key_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read api key usage" ON public.api_key_usage
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.api_key_peek(_hash text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare r public.api_keys; recent integer;
begin
  select * into r from public.api_keys where key_hash = _hash;
  if r.id is null then return null; end if;
  select count(*) into recent from public.api_key_usage
    where key_id = r.id and created_at > now() - interval '60 seconds';
  return jsonb_build_object(
    'id', r.id,
    'name', r.name,
    'active', r.active,
    'expires_at', r.expires_at,
    'daily_credits', r.daily_credits,
    'credits_left', case when r.last_reset < current_date then r.daily_credits else r.credits end,
    'total_calls', r.total_calls,
    'last_used_at', r.last_used_at,
    'allowed_types', r.allowed_types,
    'allowed_ips', r.allowed_ips,
    'rate_per_minute', r.rate_per_minute,
    'recent_calls', recent
  );
end $function$;

CREATE OR REPLACE FUNCTION public.api_key_refund(_hash text)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare left_credits integer;
begin
  update public.api_keys
    set credits = credits + 1, total_calls = greatest(total_calls - 1, 0)
    where key_hash = _hash and last_reset = current_date
    returning credits into left_credits;
  return coalesce(left_credits, -1);
end $function$;

CREATE OR REPLACE FUNCTION public.api_key_log_usage(_key_id uuid, _type text, _status integer, _code text, _count integer, _ms integer)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  insert into public.api_key_usage (key_id, search_type, status, code, result_count, duration_ms)
  values (_key_id, left(_type, 30), _status, left(_code, 40), greatest(coalesce(_count, 0), 0), greatest(coalesce(_ms, 0), 0));
  delete from public.api_key_usage where key_id = _key_id and created_at < now() - interval '30 days';
end $function$;

CREATE OR REPLACE FUNCTION public.api_key_add_credits(_id uuid, _amount integer)
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare left_credits integer;
begin
  if _amount is null or _amount < 1 or _amount > 100000 then
    raise exception 'Montant invalide';
  end if;
  update public.api_keys
    set credits = (case when last_reset < current_date then daily_credits else credits end) + _amount,
        last_reset = current_date
    where id = _id
    returning credits into left_credits;
  return coalesce(left_credits, -1);
end $function$;

CREATE OR REPLACE FUNCTION public.api_key_usage_summary(_key_id uuid)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'days', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'calls', coalesce(u.calls, 0), 'ok', coalesce(u.ok, 0), 'errors', coalesce(u.calls, 0) - coalesce(u.ok, 0)) order by d.day), '[]'::jsonb)
      from (select generate_series((now() at time zone 'utc')::date - 6, (now() at time zone 'utc')::date, interval '1 day')::date as day) d
      left join (
        select (created_at at time zone 'utc')::date as day, count(*) as calls, count(*) filter (where code = 'OK') as ok
        from public.api_key_usage where key_id = _key_id and created_at > now() - interval '8 days' group by 1
      ) u on u.day = d.day
    ),
    'by_type', (
      select coalesce(jsonb_agg(jsonb_build_object('type', t.search_type, 'calls', t.calls) order by t.calls desc), '[]'::jsonb)
      from (select search_type, count(*) as calls from public.api_key_usage
            where key_id = _key_id and created_at > now() - interval '7 days' and search_type is not null
            group by 1 order by 2 desc limit 10) t
    ),
    'recent', (
      select coalesce(jsonb_agg(jsonb_build_object('at', r.created_at, 'type', r.search_type, 'status', r.status, 'code', r.code, 'results', r.result_count, 'duration_ms', r.duration_ms) order by r.created_at desc), '[]'::jsonb)
      from (select * from public.api_key_usage where key_id = _key_id order by created_at desc limit 20) r
    ),
    'avg_duration_ms', (
      select coalesce(round(avg(duration_ms))::integer, 0) from public.api_key_usage
      where key_id = _key_id and code = 'OK' and created_at > now() - interval '7 days'
    )
  );
$function$;

REVOKE ALL ON FUNCTION public.api_key_peek(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.api_key_refund(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.api_key_log_usage(uuid, text, integer, text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.api_key_add_credits(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.api_key_usage_summary(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_key_peek(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.api_key_refund(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.api_key_log_usage(uuid, text, integer, text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.api_key_add_credits(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.api_key_usage_summary(uuid) TO service_role;