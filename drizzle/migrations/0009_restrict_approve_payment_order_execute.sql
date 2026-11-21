REVOKE ALL ON FUNCTION public.approve_payment_order(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_payment_order(uuid, uuid, text) TO service_role;