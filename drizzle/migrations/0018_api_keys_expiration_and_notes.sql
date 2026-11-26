ALTER TABLE public.api_keys
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS note TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_api_keys_expires_at
  ON public.api_keys (expires_at)
  WHERE expires_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.api_key_consume(_hash text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  r public.api_keys;
begin
  select * into r from public.api_keys where key_hash = _hash;
  if r.id is null then
    return -1;
  end if;

  if r.expires_at is not null and r.expires_at <= now() then
    return -2;
  end if;

  if not r.active then
    return -1;
  end if;

  update public.api_keys
    set credits = daily_credits, last_reset = current_date
    where id = r.id and last_reset < current_date;

  update public.api_keys
    set credits = credits - 1, total_calls = total_calls + 1, last_used_at = now()
    where id = r.id
      and active
      and credits > 0
      and (expires_at is null or expires_at > now())
    returning * into r;

  if r.id is null then
    return -1;
  end if;

  return r.credits;
end
$function$;