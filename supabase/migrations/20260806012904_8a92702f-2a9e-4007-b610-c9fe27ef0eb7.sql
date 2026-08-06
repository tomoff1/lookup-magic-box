REVOKE EXECUTE ON FUNCTION public.admin_update_profile(uuid, integer, boolean, integer, text) FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_update_profile(uuid, integer, boolean, integer, text) FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_profile(uuid, integer, boolean, integer, text) TO service_role;