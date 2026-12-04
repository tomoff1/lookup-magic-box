-- Executed only in the isolated fixture created by scripts/test-discord-v2-database.mjs.
BEGIN;
CREATE FUNCTION pg_temp.assert(_condition boolean, _message text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF _condition IS NOT TRUE THEN RAISE EXCEPTION 'Assertion failed: %', _message; END IF; END $$;
CREATE FUNCTION pg_temp.expect_error(_statement text, _message text) RETURNS void LANGUAGE plpgsql AS $$
DECLARE _caught boolean := false;
BEGIN
  BEGIN EXECUTE _statement;
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%' || _message || '%' THEN RAISE; END IF;
    _caught := true;
  END;
  PERFORM pg_temp.assert(_caught, 'expected error ' || _message);
END $$;

CREATE FUNCTION pg_temp.reserve(_user uuid, _request uuid, _discord text) RETURNS jsonb LANGUAGE sql AS $$
  SELECT public.discord_v2_reserve(_user, _request, _discord, price_credits, charge_empty)
    FROM public.discord_v2_settings WHERE id=true;
$$;

SELECT pg_temp.assert(NOT (SELECT enabled FROM discord_v2_settings), 'disabled by default');
SELECT pg_temp.assert(NOT has_table_privilege('authenticated', 'public.discord_v2_settings', 'SELECT'), 'settings are server-only');
SELECT pg_temp.assert(NOT has_table_privilege('anon', 'public.discord_v2_requests', 'SELECT'), 'ledger is private');
SELECT pg_temp.assert(NOT has_function_privilege('authenticated', 'public.discord_v2_reserve(uuid,uuid,text,integer,boolean)', 'EXECUTE'), 'members cannot debit or select targets directly');
SELECT pg_temp.assert(NOT has_function_privilege('anon', 'public.discord_v2_finish(uuid,uuid,boolean,boolean)', 'EXECUTE'), 'anonymous cannot finalize');
SELECT pg_temp.assert(NOT has_function_privilege('authenticated', 'public.discord_v2_cleanup()', 'EXECUTE'), 'members cannot refund');
SELECT pg_temp.assert((SELECT bool_and(relrowsecurity) FROM pg_class WHERE oid IN ('public.discord_v2_requests'::regclass,'public.discord_v2_settings'::regclass)), 'RLS enabled');
SELECT pg_temp.assert((SELECT count(*)=0 FROM pg_policy WHERE polrelid IN ('public.discord_v2_requests'::regclass,'public.discord_v2_settings'::regclass)), 'no browser policies');

INSERT INTO profiles(id,credits,daily_limit,last_credit_reset) VALUES
  ('00000000-0000-4000-8000-000000000001', 20, 100, current_date),
  ('00000000-0000-4000-8000-000000000002', 20, 100, current_date);
INSERT INTO member_integrations(user_id,discord_id) VALUES
  ('00000000-0000-4000-8000-000000000001','123456789012345678'),
  ('00000000-0000-4000-8000-000000000002','223456789012345678');

DO $$
DECLARE _u uuid := '00000000-0000-4000-8000-000000000001'; _id uuid := gen_random_uuid(); _result jsonb;
BEGIN
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.reserve(%L,%L,%L)',_u,_id,'123456789012345678'),'DISCORD_V2_DISABLED');
  UPDATE discord_v2_settings SET enabled=true, price_credits=4;
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.reserve(%L,%L,%L)',_u,_id,'223456789012345678'),'DISCORD_V2_ACCOUNT_NOT_LINKED');
  PERFORM pg_temp.assert((SELECT credits=20 FROM profiles WHERE id=_u),'unauthorized calls do not debit');
  PERFORM pg_temp.expect_error(format('SELECT public.discord_v2_reserve(%L,%L,%L,1,false)',_u,_id,'123456789012345678'),'DISCORD_V2_PRICE_CHANGED');
  PERFORM pg_temp.expect_error(format('SELECT public.discord_v2_reserve(%L,%L,%L,4,true)',_u,_id,'123456789012345678'),'DISCORD_V2_PRICE_CHANGED');
  _result := pg_temp.reserve(_u,_id,'123456789012345678');
  PERFORM pg_temp.assert(_result->>'cost'='4','price from database');
  PERFORM pg_temp.assert((SELECT credits=16 FROM profiles WHERE id=_u),'credits reserved before provider');
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.reserve(%L,%L,%L)',_u,_id,'123456789012345678'),'DISCORD_V2_ALREADY_REQUESTED');
  PERFORM pg_temp.assert((SELECT credits=16 FROM profiles WHERE id=_u),'duplicate does not debit twice');
  UPDATE discord_v2_settings SET price_credits=9;
  _result := discord_v2_finish(_u,_id,true,true);
  PERFORM pg_temp.assert(_result = '{"creditsLeft":16,"chargedCredits":4,"allowed":true}'::jsonb,'price snapshot survives administrator change');
  _result := discord_v2_finish(_u,_id,false,false);
  PERFORM pg_temp.assert(_result = '{"creditsLeft":16,"chargedCredits":4,"allowed":false}'::jsonb,'cannot refund completed success');
END $$;

DO $$
DECLARE _u uuid := '00000000-0000-4000-8000-000000000001'; _id uuid := gen_random_uuid(); _result jsonb;
BEGIN
  _result := pg_temp.reserve(_u,_id,'123456789012345678');
  _result := discord_v2_finish(_u,_id,false,false);
  PERFORM pg_temp.assert(_result = '{"creditsLeft":16,"chargedCredits":0,"allowed":false}'::jsonb,'provider failure refunded');
  _result := discord_v2_finish(_u,_id,false,false);
  PERFORM pg_temp.assert((_result->>'creditsLeft')::integer=16,'double refund cannot create credits');

  _id := gen_random_uuid();
  PERFORM pg_temp.reserve(_u,_id,'123456789012345678');
  UPDATE discord_v2_settings SET charge_empty=true;
  _result := discord_v2_finish(_u,_id,true,false);
  PERFORM pg_temp.assert(_result = '{"creditsLeft":16,"chargedCredits":0,"allowed":true}'::jsonb,'empty policy snapshot is respected');
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.reserve(%L,gen_random_uuid(),%L)',_u,'123456789012345678'),'DISCORD_V2_USER_RATE_LIMIT');
END $$;

-- Independent quota/security scenarios clear fixture attempts between cases.
TRUNCATE discord_v2_requests, search_logs;
UPDATE discord_v2_settings SET price_credits=4, charge_empty=false;
DO $$
DECLARE _u uuid := '00000000-0000-4000-8000-000000000001'; _id uuid := gen_random_uuid(); _result jsonb;
BEGIN
  PERFORM pg_temp.reserve(_u,_id,'123456789012345678');
  UPDATE discord_v2_requests SET expires_at=clock_timestamp()-interval '1 second' WHERE request_id=_id;
  PERFORM pg_temp.assert(discord_v2_cleanup()=1,'abandoned request recovered');
  PERFORM pg_temp.assert(discord_v2_cleanup()=0,'cleanup is idempotent');
  _result := discord_v2_finish(_u,_id,true,true);
  PERFORM pg_temp.assert(_result = '{"creditsLeft":16,"chargedCredits":0,"allowed":false}'::jsonb,'late success cannot release data or debit');

  _id := gen_random_uuid(); PERFORM pg_temp.reserve(_u,_id,'123456789012345678');
  UPDATE profiles SET banned=true WHERE id=_u;
  _result := discord_v2_finish(_u,_id,true,true);
  PERFORM pg_temp.assert(_result = '{"creditsLeft":16,"chargedCredits":0,"allowed":false}'::jsonb,'suspension during provider request refunds and withholds');
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.reserve(%L,gen_random_uuid(),%L)',_u,'123456789012345678'),'DISCORD_V2_ACCOUNT_UNAVAILABLE');
  UPDATE profiles SET banned=false WHERE id=_u;

  _id := gen_random_uuid(); PERFORM pg_temp.reserve(_u,_id,'123456789012345678');
  UPDATE member_integrations SET discord_id='323456789012345678' WHERE user_id=_u;
  _result := discord_v2_finish(_u,_id,true,true);
  PERFORM pg_temp.assert(_result->>'allowed'='false' AND _result->>'chargedCredits'='0','relinked target cannot reveal old response');
  UPDATE member_integrations SET discord_id='123456789012345678' WHERE user_id=_u;
END $$;

TRUNCATE discord_v2_requests, search_logs;
DO $$
DECLARE _u uuid := '00000000-0000-4000-8000-000000000001'; _id uuid := gen_random_uuid(); _result jsonb;
BEGIN
  PERFORM pg_temp.reserve(_u,_id,'123456789012345678');
  UPDATE discord_v2_settings SET enabled=false;
  _result := discord_v2_finish(_u,_id,true,true);
  PERFORM pg_temp.assert(_result = '{"creditsLeft":16,"chargedCredits":0,"allowed":false}'::jsonb,'disable while in flight refunds and withholds');
  UPDATE discord_v2_settings SET enabled=true, blocked_until=clock_timestamp()+interval '60 seconds';
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.reserve(%L,gen_random_uuid(),%L)',_u,'123456789012345678'),'DISCORD_V2_PROVIDER_LIMIT');
  UPDATE discord_v2_settings SET blocked_until=null;
  UPDATE profiles SET credits=0 WHERE id=_u;
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.reserve(%L,gen_random_uuid(),%L)',_u,'123456789012345678'),'DISCORD_V2_INSUFFICIENT_CREDITS');
  UPDATE profiles SET credits=16, daily_limit=1 WHERE id=_u;
  PERFORM pg_temp.expect_error(format('SELECT pg_temp.reserve(%L,gen_random_uuid(),%L)',_u,'123456789012345678'),'DISCORD_V2_DAILY_LIMIT');
END $$;

TRUNCATE discord_v2_requests, search_logs;
UPDATE profiles SET daily_limit=100;
UPDATE discord_v2_settings SET requests_per_minute=1;
DO $$
DECLARE _id uuid := gen_random_uuid();
BEGIN
  PERFORM pg_temp.reserve('00000000-0000-4000-8000-000000000001',_id,'123456789012345678');
  PERFORM pg_temp.expect_error('SELECT pg_temp.reserve(''00000000-0000-4000-8000-000000000002'',gen_random_uuid(),''223456789012345678'')','DISCORD_V2_RATE_LIMIT');
  PERFORM pg_temp.expect_error(format('SELECT discord_v2_finish(%L,%L,false,false)','00000000-0000-4000-8000-000000000002',_id),'DISCORD_V2_REQUEST_NOT_FOUND');
END $$;

DO $$
DECLARE _request uuid;
BEGIN
  SELECT request_id INTO _request FROM discord_v2_requests LIMIT 1;
  PERFORM discord_v2_finish('00000000-0000-4000-8000-000000000001',_request,false,false);
  UPDATE discord_v2_requests SET finished_at=clock_timestamp()-interval '31 days' WHERE request_id=_request;
  PERFORM discord_v2_cleanup();
  PERFORM pg_temp.assert(NOT EXISTS(SELECT 1 FROM discord_v2_requests WHERE request_id=_request),'completed ledger purged after 30 days');
  PERFORM pg_temp.assert((SELECT count(*)=1 FROM search_logs),'purge does not change existing search-log retention');
END $$;

DO $$
BEGIN
  PERFORM public.consume_lookup_credit('00000000-0000-4000-8000-000000000002','discord','223456789012345678',0);
  PERFORM pg_temp.assert((SELECT credits=19 FROM profiles WHERE id='00000000-0000-4000-8000-000000000002'),'Discord V1 keeps its existing one-credit debit');
  PERFORM pg_temp.assert(NOT EXISTS(SELECT 1 FROM discord_v2_requests),'V1 does not enter V2 ledger');
END $$;
ROLLBACK;
