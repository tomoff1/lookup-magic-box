-- 1. Réglages paiements & alertes Telegram (ligne unique id = 1)
CREATE TABLE IF NOT EXISTS public.payment_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ltc_address text NOT NULL DEFAULT '',
  ltc_discount_pct integer NOT NULL DEFAULT 10 CHECK (ltc_discount_pct >= 0 AND ltc_discount_pct <= 50),
  paypal_url text NOT NULL DEFAULT '',
  card_url text NOT NULL DEFAULT '',
  alert_on_order boolean NOT NULL DEFAULT true,
  alert_on_signup boolean NOT NULL DEFAULT true,
  alert_on_module_down boolean NOT NULL DEFAULT true,
  last_down_modules text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, UPDATE ON public.payment_settings TO authenticated;
GRANT ALL ON public.payment_settings TO service_role;

ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read payment settings"
  ON public.payment_settings FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins update payment settings"
  ON public.payment_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.payment_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 2. Commandes de crédits (Litecoin, PayPal, Carte)
CREATE TABLE IF NOT EXISTS public.payment_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pack_name text NOT NULL,
  credits integer NOT NULL CHECK (credits > 0 AND credits <= 1000000),
  amount_eur numeric(10, 2) NOT NULL CHECK (amount_eur > 0),
  method text NOT NULL CHECK (method IN ('litecoin', 'paypal', 'card')),
  reference_code text NOT NULL,
  txid text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note text NOT NULL DEFAULT '',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_orders_user_idx ON public.payment_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_orders_status_idx ON public.payment_orders(status, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.payment_orders TO authenticated;
GRANT ALL ON public.payment_orders TO service_role;

ALTER TABLE public.payment_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own payment orders"
  ON public.payment_orders FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users create own pending payment orders"
  ON public.payment_orders FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "Admins update payment orders"
  ON public.payment_orders FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.approve_payment_order(_order_id uuid, _admin_id uuid, _note text DEFAULT '')
RETURNS TABLE(user_id uuid, credits_added integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private'
AS $$
DECLARE
  _ord public.payment_orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT private.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;

  SELECT * INTO _ord FROM public.payment_orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Commande introuvable'; END IF;
  IF _ord.status <> 'pending' THEN RAISE EXCEPTION 'Commande déjà traitée'; END IF;

  UPDATE public.payment_orders
  SET status = 'approved',
      reviewed_by = _admin_id,
      reviewed_at = now(),
      admin_note = left(coalesce(_note, ''), 300)
  WHERE id = _order_id;

  UPDATE public.profiles
  SET credits = least(credits::bigint + _ord.credits, 2147483647)::integer
  WHERE id = _ord.user_id;

  RETURN QUERY SELECT _ord.user_id, _ord.credits;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_payment_order(uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_payment_order(uuid, uuid, text) TO service_role;

-- 3. Parrainage
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code text;

UPDATE public.profiles
SET referral_code = upper(substr(md5(id::text || 'lookupdb-ref'), 1, 8))
WHERE referral_code IS NULL;

ALTER TABLE public.profiles
  ALTER COLUMN referral_code SET DEFAULT upper(substr(md5(gen_random_uuid()::text), 1, 8));

CREATE UNIQUE INDEX IF NOT EXISTS profiles_referral_code_uidx ON public.profiles(referral_code);

CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  referred_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  referrer_bonus integer NOT NULL DEFAULT 15,
  referred_bonus integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (referrer_id <> referred_id)
);

CREATE INDEX IF NOT EXISTS referrals_referrer_idx ON public.referrals(referrer_id, created_at DESC);

GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own referrals"
  ON public.referrals FOR SELECT TO authenticated
  USING (auth.uid() = referrer_id OR auth.uid() = referred_id OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.claim_referral(_referred_id uuid, _code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _referrer_id uuid;
  _inserted uuid;
BEGIN
  IF _referred_id IS NULL OR length(trim(coalesce(_code, ''))) < 4 THEN
    RETURN false;
  END IF;

  SELECT id INTO _referrer_id
  FROM public.profiles
  WHERE upper(referral_code) = upper(trim(_code)) AND NOT banned
  LIMIT 1;

  IF _referrer_id IS NULL OR _referrer_id = _referred_id THEN
    RETURN false;
  END IF;

  INSERT INTO public.referrals (referrer_id, referred_id, referrer_bonus, referred_bonus)
  VALUES (_referrer_id, _referred_id, 15, 10)
  ON CONFLICT (referred_id) DO NOTHING
  RETURNING id INTO _inserted;

  IF _inserted IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.profiles SET credits = least(credits::bigint + 15, 2147483647)::integer WHERE id = _referrer_id;
  UPDATE public.profiles SET credits = least(credits::bigint + 10, 2147483647)::integer WHERE id = _referred_id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_referral(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_referral(uuid, text) TO service_role;