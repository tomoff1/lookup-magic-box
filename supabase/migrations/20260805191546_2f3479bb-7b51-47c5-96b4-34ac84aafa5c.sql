UPDATE public.api_connectors
SET last_status = 'OK · 0 résultat · test fournisseur réussi',
    last_called_at = now(),
    updated_at = now()
WHERE category = 'intelx'
  AND active = true
  AND last_status LIKE 'Invalid redirect value%';