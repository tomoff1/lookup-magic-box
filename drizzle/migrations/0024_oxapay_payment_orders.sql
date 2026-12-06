ALTER TABLE public.payment_orders
  ADD COLUMN IF NOT EXISTS provider_track_id text,
  ADD COLUMN IF NOT EXISTS provider_payment_url text;

ALTER TABLE public.payment_orders DROP CONSTRAINT payment_orders_method_check;
ALTER TABLE public.payment_orders ADD CONSTRAINT payment_orders_method_check
  CHECK (method = ANY (ARRAY['litecoin'::text, 'paypal'::text, 'card'::text, 'oxapay'::text]));

CREATE UNIQUE INDEX IF NOT EXISTS payment_orders_provider_track_id_key
  ON public.payment_orders (provider_track_id) WHERE provider_track_id IS NOT NULL;

DROP POLICY "Users create own pending payment orders" ON public.payment_orders;
CREATE POLICY "Users create own pending payment orders" ON public.payment_orders
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND method <> 'oxapay'
    AND provider_track_id IS NULL
    AND provider_payment_url IS NULL
  );