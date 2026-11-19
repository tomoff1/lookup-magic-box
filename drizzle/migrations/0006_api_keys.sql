create table public.api_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  key_hash text not null unique,
  key_prefix text not null,
  daily_credits int not null default 100,
  credits int not null default 100,
  last_reset date not null default current_date,
  active boolean not null default true,
  total_calls int not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.api_keys to authenticated;
grant all on public.api_keys to service_role;
alter table public.api_keys enable row level security;
create policy "Admins manage api keys" on public.api_keys for all to authenticated
  using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create or replace function public.api_key_consume(_hash text)
returns int language plpgsql security definer set search_path = public as $$
declare r public.api_keys;
begin
  update public.api_keys set credits = daily_credits, last_reset = current_date
    where key_hash = _hash and last_reset < current_date;
  update public.api_keys set credits = credits - 1, total_calls = total_calls + 1, last_used_at = now()
    where key_hash = _hash and active and credits > 0 returning * into r;
  if r.id is null then return -1; end if;
  return r.credits;
end $$;
revoke all on function public.api_key_consume(text) from public, anon, authenticated;
grant execute on function public.api_key_consume(text) to service_role;