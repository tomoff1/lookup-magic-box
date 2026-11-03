create table public.site_settings (
  id integer primary key default 1 constraint site_settings_single_row check (id = 1),
  maintenance_active boolean not null default false,
  maintenance_message text not null default '',
  maintenance_started_at timestamptz,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;
grant all on public.site_settings to service_role;

alter table public.site_settings enable row level security;

create policy "Maintenance status is public"
  on public.site_settings for select to anon, authenticated using (true);

create policy "Admins can update site settings"
  on public.site_settings for update to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

insert into public.site_settings (id, maintenance_active) values (1, false)
  on conflict (id) do nothing;