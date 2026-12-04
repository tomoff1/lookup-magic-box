CREATE OR REPLACE FUNCTION public.api_key_peek(_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare r public.api_keys;
begin
  select * into r from public.api_keys where key_hash = _hash;
  if r.id is null then return null; end if;
  return jsonb_build_object(
    'name', r.name,
    'active', r.active,
    'expires_at', r.expires_at,
    'daily_credits', r.daily_credits,
    'credits_left', case when r.last_reset < current_date then r.daily_credits else r.credits end,
    'total_calls', r.total_calls,
    'last_used_at', r.last_used_at
  );
end $$;

CREATE OR REPLACE FUNCTION public.api_key_refund(_hash text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
declare left_credits integer;
begin
  update public.api_keys
    set credits = least(credits + 1, daily_credits), total_calls = greatest(total_calls - 1, 0)
    where key_hash = _hash and last_reset = current_date
    returning credits into left_credits;
  return coalesce(left_credits, -1);
end $$;

REVOKE ALL ON FUNCTION public.api_key_peek(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.api_key_refund(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.api_key_peek(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.api_key_refund(text) TO service_role;