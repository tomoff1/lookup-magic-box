DROP POLICY IF EXISTS "search_logs_insert_own" ON public.search_logs;
REVOKE INSERT ON public.search_logs FROM authenticated;
GRANT SELECT ON public.search_logs TO authenticated;
GRANT ALL ON public.search_logs TO service_role;

DROP POLICY IF EXISTS "data_sources_select_all" ON public.data_sources;
CREATE POLICY "data_sources_select_authenticated"
ON public.data_sources
FOR SELECT
TO authenticated
USING (true);
REVOKE SELECT ON public.data_sources FROM anon;
GRANT SELECT ON public.data_sources TO authenticated;
GRANT ALL ON public.data_sources TO service_role;