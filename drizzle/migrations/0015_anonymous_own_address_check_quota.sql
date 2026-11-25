CREATE TABLE public.own_address_checks (address_hash text PRIMARY KEY, last_checked_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.own_address_checks TO service_role;
ALTER TABLE public.own_address_checks ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reserve_own_address_check(_hash text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF _hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Empreinte invalide'; END IF;
 INSERT INTO own_address_checks(address_hash) VALUES(_hash) ON CONFLICT(address_hash) DO UPDATE SET last_checked_at=now() WHERE own_address_checks.last_checked_at<now()-interval '24 hours';
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.reserve_own_address_check(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_own_address_check(text) TO service_role;