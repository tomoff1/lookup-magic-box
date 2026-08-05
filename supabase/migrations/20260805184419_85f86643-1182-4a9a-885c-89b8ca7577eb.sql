UPDATE public.api_connectors
SET active = false,
    last_status = 'Module non inclus dans l’accès de cette clé API',
    last_called_at = now(),
    updated_at = now()
WHERE name IN (
  'Lookup2BZ (Recherche avancée)',
  'Lookup2BZ (Snapchat)',
  'Lookup2BZ (TikTok)'
);

UPDATE public.api_connectors
SET results_path = 'data',
    updated_at = now()
WHERE name = 'Lookup2BZ (IP)';