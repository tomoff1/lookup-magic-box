UPDATE public.api_connectors
SET active = false,
    updated_at = now()
WHERE active = true
  AND last_status = 'Module non inclus dans l’accès de cette clé API';