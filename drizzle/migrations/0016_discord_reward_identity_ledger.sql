CREATE TABLE public.discord_link_rewards (discord_id text PRIMARY KEY, user_id uuid UNIQUE NOT NULL, claimed_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.discord_link_rewards TO service_role;
ALTER TABLE public.discord_link_rewards ENABLE ROW LEVEL SECURITY;
INSERT INTO public.discord_link_rewards(discord_id,user_id) SELECT discord_id,user_id FROM public.member_integrations WHERE discord_reward_claimed AND discord_id IS NOT NULL ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.complete_discord_link(_user uuid,_discord text,_name text,_member boolean) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _claimed boolean;
BEGIN
 PERFORM 1 FROM profiles WHERE id=_user AND NOT banned FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Compte indisponible'; END IF;
 IF _discord !~ '^[0-9]{16,22}$' THEN RAISE EXCEPTION 'Identifiant Discord invalide'; END IF;
 IF EXISTS(SELECT 1 FROM member_integrations WHERE discord_id=_discord AND user_id<>_user) THEN RAISE EXCEPTION 'Discord déjà lié'; END IF;
 INSERT INTO member_integrations(user_id,discord_id,discord_name) VALUES(_user,_discord,left(_name,80)) ON CONFLICT(user_id) DO UPDATE SET discord_id=_discord,discord_name=left(_name,80),updated_at=now();
 IF _member AND NOT EXISTS(SELECT 1 FROM member_integrations WHERE user_id=_user AND discord_reward_claimed) THEN
 INSERT INTO discord_link_rewards(discord_id,user_id) VALUES(_discord,_user) ON CONFLICT DO NOTHING;
 _claimed := FOUND;
 IF _claimed THEN
 UPDATE member_integrations SET discord_reward_claimed=true WHERE user_id=_user;
 UPDATE profiles SET credits=least(credits::bigint+5,2147483647)::integer WHERE id=_user;
 RETURN 5;
 END IF;
 END IF;
 RETURN 0;
END $$;
REVOKE ALL ON FUNCTION public.complete_discord_link(uuid,text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.complete_discord_link(uuid,text,text,boolean) TO service_role;