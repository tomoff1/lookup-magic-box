CREATE TABLE public.api_connectors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL,
  method text NOT NULL DEFAULT 'GET',
  url_template text NOT NULL,
  api_key text,
  key_location text NOT NULL DEFAULT 'query',
  key_param text NOT NULL DEFAULT 'key',
  body_template text,
  results_path text,
  active boolean NOT NULL DEFAULT true,
  last_status text,
  last_called_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.api_connectors TO authenticated;
GRANT ALL ON public.api_connectors TO service_role;

ALTER TABLE public.api_connectors ENABLE ROW LEVEL SECURITY;

CREATE POLICY api_connectors_admin_all ON public.api_connectors
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER api_connectors_updated_at
  BEFORE UPDATE ON public.api_connectors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();