CREATE TABLE public.support_tickets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 subject text NOT NULL CHECK (length(subject) BETWEEN 3 AND 120), category text NOT NULL DEFAULT 'general' CHECK(category IN ('general','payment','search','account')),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','answered','closed')), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY tickets_private_read ON public.support_tickets FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE INDEX support_tickets_owner ON public.support_tickets(user_id, updated_at DESC);
CREATE TABLE public.support_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
 author_id uuid NOT NULL, is_admin boolean NOT NULL DEFAULT false, body text NOT NULL CHECK(length(body) BETWEEN 1 AND 4000), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.support_messages TO authenticated;
GRANT ALL ON public.support_messages TO service_role;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY messages_private_read ON public.support_messages FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND (t.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))));
CREATE INDEX support_messages_ticket ON public.support_messages(ticket_id, created_at);
CREATE OR REPLACE FUNCTION public.create_support_ticket(_subject text, _category text, _body text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id = auth.uid() AND NOT banned) THEN RAISE EXCEPTION 'Compte indisponible'; END IF;
 INSERT INTO support_tickets(user_id,subject,category) VALUES(auth.uid(),trim(_subject),_category) RETURNING id INTO _id;
 INSERT INTO support_messages(ticket_id,author_id,body) VALUES(_id,auth.uid(),trim(_body));
 RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.create_support_ticket(text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_support_ticket(text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.reply_support_ticket(_ticket uuid, _body text, _close boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _t support_tickets%ROWTYPE; _admin boolean := public.has_role(auth.uid(),'admin');
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND NOT banned) THEN RAISE EXCEPTION 'Compte indisponible'; END IF;
 SELECT * INTO _t FROM support_tickets WHERE id=_ticket FOR UPDATE;
 IF NOT FOUND OR (_t.user_id <> auth.uid() AND NOT _admin) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 IF _close AND NOT _admin THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 IF length(trim(_body)) > 0 THEN
 IF _t.status='closed' AND NOT _admin THEN RAISE EXCEPTION 'Ticket clôturé'; END IF;
 INSERT INTO support_messages(ticket_id,author_id,is_admin,body) VALUES(_ticket,auth.uid(),_admin,trim(_body));
 END IF;
 UPDATE support_tickets SET status=CASE WHEN _close THEN 'closed' WHEN _admin THEN 'answered' ELSE 'open' END, updated_at=now() WHERE id=_ticket;
END $$;
REVOKE ALL ON FUNCTION public.reply_support_ticket(uuid,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reply_support_ticket(uuid,text,boolean) TO authenticated;
CREATE TABLE public.credit_gifts (
 id uuid PRIMARY KEY, recipient_id uuid NOT NULL REFERENCES public.profiles(id), admin_id uuid NOT NULL,
 amount integer NOT NULL CHECK(amount BETWEEN 1 AND 10000), reason text NOT NULL CHECK(length(reason) BETWEEN 3 AND 200), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.credit_gifts TO authenticated;
GRANT ALL ON public.credit_gifts TO service_role;
ALTER TABLE public.credit_gifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY gift_admin_read ON public.credit_gifts FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.grant_credit_gift(_id uuid,_recipient uuid,_admin uuid,_amount integer,_reason text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_admin AND NOT banned) OR NOT public.has_role(_admin,'admin') THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 PERFORM 1 FROM profiles WHERE id=_recipient AND NOT banned FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Compte introuvable ou suspendu'; END IF;
 INSERT INTO credit_gifts(id,recipient_id,admin_id,amount,reason) VALUES(_id,_recipient,_admin,_amount,trim(_reason)) ON CONFLICT(id) DO NOTHING;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE profiles SET credits=least(credits::bigint+_amount,2147483647)::integer WHERE id=_recipient;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.grant_credit_gift(uuid,uuid,uuid,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grant_credit_gift(uuid,uuid,uuid,integer,text) TO service_role;
CREATE TABLE public.member_integrations (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, discord_id text UNIQUE, discord_name text,
 discord_reward_claimed boolean NOT NULL DEFAULT false, telegram_id bigint UNIQUE,
 notify_credits boolean NOT NULL DEFAULT false, notify_modules boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.member_integrations TO authenticated;
GRANT ALL ON public.member_integrations TO service_role;
ALTER TABLE public.member_integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY integration_owner_read ON public.member_integrations FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.save_notification_preferences(_credits boolean,_modules boolean,_disconnect boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND NOT banned) THEN RAISE EXCEPTION 'Compte indisponible'; END IF;
 INSERT INTO member_integrations(user_id,notify_credits,notify_modules) VALUES(auth.uid(),_credits,_modules) ON CONFLICT(user_id) DO UPDATE SET notify_credits=_credits,notify_modules=_modules,telegram_id=CASE WHEN _disconnect THEN NULL ELSE member_integrations.telegram_id END,updated_at=now();
 IF _disconnect THEN UPDATE member_integrations SET notify_credits=false,notify_modules=false WHERE user_id=auth.uid(); END IF;
END $$;
REVOKE ALL ON FUNCTION public.save_notification_preferences(boolean,boolean,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_notification_preferences(boolean,boolean,boolean) TO authenticated;
CREATE TABLE public.member_link_requests (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('discord','telegram')), callback_url text, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.member_link_requests TO service_role;
ALTER TABLE public.member_link_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX member_link_expiry ON public.member_link_requests(expires_at);
CREATE OR REPLACE FUNCTION public.consume_telegram_link(_hash text,_telegram bigint) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _user uuid;
BEGIN
 DELETE FROM member_link_requests WHERE token_hash=_hash AND kind='telegram' AND expires_at>now() RETURNING user_id INTO _user;
 IF _user IS NULL OR NOT EXISTS(SELECT 1 FROM profiles WHERE id=_user AND NOT banned) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM member_integrations WHERE telegram_id=_telegram AND user_id<>_user) THEN RAISE EXCEPTION 'Telegram déjà lié'; END IF;
 INSERT INTO member_integrations(user_id,telegram_id) VALUES(_user,_telegram) ON CONFLICT(user_id) DO UPDATE SET telegram_id=_telegram,updated_at=now();
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.consume_telegram_link(text,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_telegram_link(text,bigint) TO service_role;
CREATE OR REPLACE FUNCTION public.complete_discord_link(_user uuid,_discord text,_name text,_member boolean) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _reward boolean;
BEGIN
 PERFORM 1 FROM profiles WHERE id=_user AND NOT banned FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Compte indisponible'; END IF;
 IF _discord !~ '^[0-9]{16,22}$' THEN RAISE EXCEPTION 'Identifiant Discord invalide'; END IF;
 IF EXISTS(SELECT 1 FROM member_integrations WHERE discord_id=_discord AND user_id<>_user) THEN RAISE EXCEPTION 'Discord déjà lié'; END IF;
 INSERT INTO member_integrations(user_id,discord_id,discord_name) VALUES(_user,_discord,left(_name,80)) ON CONFLICT(user_id) DO UPDATE SET discord_id=_discord,discord_name=left(_name,80),updated_at=now();
 UPDATE member_integrations SET discord_reward_claimed=true WHERE user_id=_user AND NOT discord_reward_claimed AND _member RETURNING true INTO _reward;
 IF _reward THEN UPDATE profiles SET credits=least(credits::bigint+5,2147483647)::integer WHERE id=_user; RETURN 5; END IF;
 RETURN 0;
END $$;
REVOKE ALL ON FUNCTION public.complete_discord_link(uuid,text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_discord_link(uuid,text,text,boolean) TO service_role;
CREATE TABLE public.member_notification_queue (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 event_key text NOT NULL, kind text NOT NULL CHECK(kind IN ('credits','module')), message text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent','failed')), attempts integer NOT NULL DEFAULT 0, claimed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,event_key)
);
GRANT ALL ON public.member_notification_queue TO service_role;
ALTER TABLE public.member_notification_queue ENABLE ROW LEVEL SECURITY;
CREATE INDEX member_notification_pending ON public.member_notification_queue(status,created_at);
CREATE OR REPLACE FUNCTION public.queue_member_credit_notification() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.credits>OLD.credits AND NOT NEW.banned AND EXISTS(SELECT 1 FROM member_integrations WHERE user_id=NEW.id AND telegram_id IS NOT NULL AND notify_credits) THEN
 INSERT INTO member_notification_queue(user_id,event_key,kind,message) VALUES(NEW.id,gen_random_uuid()::text,'credits','⚡ LookupDB : +'||(NEW.credits-OLD.credits)||' crédits. Nouveau solde : '||NEW.credits||'.');
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.queue_member_credit_notification() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER member_credit_notification AFTER UPDATE OF credits ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.queue_member_credit_notification();
CREATE OR REPLACE FUNCTION public.claim_member_notifications(_limit integer DEFAULT 50) RETURNS SETOF public.member_notification_queue LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 UPDATE member_notification_queue SET status='sending',claimed_at=now(),attempts=attempts+1 WHERE id IN (SELECT id FROM member_notification_queue WHERE (status='pending' OR (status='sending' AND claimed_at<now()-interval '10 minutes')) AND attempts<3 ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT greatest(1,least(_limit,50))) RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.claim_member_notifications(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_member_notifications(integer) TO service_role;
CREATE OR REPLACE FUNCTION public.public_platform_stats() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('members',(SELECT count(*) FROM profiles WHERE NOT banned),'searches_today',(SELECT count(*) FROM search_logs WHERE created_at >= date_trunc('day',now() AT TIME ZONE 'Europe/Paris') AT TIME ZONE 'Europe/Paris'),'searches_total',(SELECT count(*) FROM search_logs));
$$;
REVOKE ALL ON FUNCTION public.public_platform_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_platform_stats() TO anon,authenticated,service_role;
CREATE TABLE public.self_check_usage (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE, last_checked_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.self_check_usage TO service_role;
ALTER TABLE public.self_check_usage ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reserve_self_check(_user uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=_user AND NOT banned) THEN RETURN false; END IF;
 INSERT INTO self_check_usage(user_id) VALUES(_user) ON CONFLICT(user_id) DO UPDATE SET last_checked_at=now() WHERE self_check_usage.last_checked_at<now()-interval '24 hours';
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.reserve_self_check(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_self_check(uuid) TO service_role;