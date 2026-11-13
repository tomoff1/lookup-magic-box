DROP POLICY IF EXISTS "Maintenance status is public" ON public.site_settings;
CREATE POLICY "Maintenance status is public" ON public.site_settings
  FOR SELECT TO anon, authenticated USING (id = 1);
CREATE POLICY "Admins can read site settings" ON public.site_settings
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
REVOKE SELECT ON public.site_settings FROM anon, authenticated;
GRANT SELECT (id, maintenance_active, maintenance_message, maintenance_started_at) ON public.site_settings TO anon, authenticated;
GRANT UPDATE (maintenance_active, maintenance_message, maintenance_started_at, updated_by, updated_at) ON public.site_settings TO authenticated;
GRANT ALL ON public.site_settings TO service_role;