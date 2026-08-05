UPDATE public.api_connectors
SET key_location = 'query',
    key_param = 'apikey',
    updated_at = now()
WHERE lower(name) LIKE 'lookup2bz%';

UPDATE public.api_connectors
SET url_template = 'https://api.lookup2bz.xyz/api/v1/advanced?display_name={query}',
    results_path = 'remote.results',
    updated_at = now()
WHERE name = 'Lookup2BZ (Recherche avancée)';

UPDATE public.api_connectors
SET url_template = 'https://api.lookup2bz.xyz/api/v1/domain?query={query}',
    results_path = 'data',
    updated_at = now()
WHERE name = 'Lookup2BZ (Domaine)';

UPDATE public.api_connectors
SET url_template = 'https://api.lookup2bz.xyz/api/v1/snapchat?query={query}',
    results_path = 'prevname_result',
    updated_at = now()
WHERE name = 'Lookup2BZ (Snapchat)';

UPDATE public.api_connectors
SET url_template = 'https://api.lookup2bz.xyz/api/v1/tiktok?query={query}',
    results_path = NULL,
    updated_at = now()
WHERE name = 'Lookup2BZ (TikTok)';

UPDATE public.api_connectors
SET results_path = NULL,
    updated_at = now()
WHERE name = 'Lookup2BZ (IP)';