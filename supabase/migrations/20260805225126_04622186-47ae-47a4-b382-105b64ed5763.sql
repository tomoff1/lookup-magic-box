UPDATE public.api_connectors
SET url_template = 'https://x4ltosint.fr/search.php?apikey={key}&{smart_query}'
WHERE url_template LIKE 'https://x4ltosint.fr/search.php%';