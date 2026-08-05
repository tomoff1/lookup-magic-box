UPDATE public.api_connectors
SET url_template = 'https://x4ltosint.fr/search.php?apikey={key}&query={query}',
    method = 'GET',
    key_location = 'none',
    key_param = 'apikey',
    results_path = 'results',
    body_template = NULL,
    last_status = 'Configuration X4LT corrigée — prête à tester',
    last_called_at = NULL
WHERE active = true
  AND url_template LIKE 'https://x4ltosint.fr/%';