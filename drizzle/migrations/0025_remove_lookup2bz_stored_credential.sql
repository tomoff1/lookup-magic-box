UPDATE public.api_connectors
SET api_key = NULL, updated_at = now()
WHERE lower(name) = 'lookup2bz'
   OR url_template ILIKE 'https://api.lookup2bz.xyz/%';