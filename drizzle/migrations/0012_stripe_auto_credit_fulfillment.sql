CREATE TABLE IF NOT EXISTS public.stripe_credit_fulfillments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stripe_session_id text NOT NULL UNIQUE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pack_id text NOT NULL,
  pack_name text NOT NULL,
  credits integer NOT NULL CHECK (credits > 0),
  amount_eur numeric(10, 2) NOT NULL CHECK (amount_eur >= 0),
  environment text NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox', 'live')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stripe_credit_fulfillments_user_id
  ON public.stripe_credit_fulfillments(user_id);

GRANT SELECT ON public.stripe_credit_fulfillments TO authenticated;
GRANT ALL ON public.stripe_credit_fulfillments TO service_role;

ALTER TABLE public.stripe_credit_fulfillments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own stripe fulfillments"
  ON public.stripe_credit_fulfillments
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all stripe fulfillments"
  ON public.stripe_credit_fulfillments
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.fulfill_stripe_credit_order(
  _session_id text,
  _user_id uuid,
  _pack_id text,
  _pack_name text,
  _credits integer,
  _amount_eur numeric,
  _environment text DEFAULT 'sandbox'
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _inserted uuid;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Accès refusé';
  END IF;
  IF length(trim(coalesce(_session_id, ''))) < 6 THEN
    RAISE EXCEPTION 'Session invalide';
  END IF;
  IF _credits IS NULL OR _credits <= 0 OR _credits > 100000 THEN
    RAISE EXCEPTION 'Nombre de crédits invalide';
  END IF;

  INSERT INTO public.stripe_credit_fulfillments (
    stripe_session_id, user_id, pack_id, pack_name, credits, amount_eur, environment
  )
  VALUES (
    trim(_session_id), _user_id, left(trim(_pack_id), 64), left(trim(_pack_name), 120),
    _credits, _amount_eur, CASE WHEN _environment = 'live' THEN 'live' ELSE 'sandbox' END
  )
  ON CONFLICT (stripe_session_id) DO NOTHING
  RETURNING id INTO _inserted;

  IF _inserted IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.profiles
  SET credits = least(credits::bigint + _credits, 2147483647)::integer
  WHERE id = _user_id;

  INSERT INTO public.payment_orders (
    user_id, pack_name, credits, amount_eur, method, reference_code, txid, status, admin_note, reviewed_at
  )
  VALUES (
    _user_id,
    left(trim(_pack_name), 120),
    _credits,
    _amount_eur,
    'card',
    'stripe:' || left(trim(_session_id), 32),
    left(trim(_session_id), 180),
    'approved',
    CASE WHEN _environment = 'live' THEN 'Crédité automatiquement (Carte)' ELSE 'Crédité automatiquement (Test)' END,
    now()
  );

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.fulfill_stripe_credit_order(text, uuid, text, text, integer, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fulfill_stripe_credit_order(text, uuid, text, text, integer, numeric, text) TO service_role;