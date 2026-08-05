-- Mise à jour de la configuration X4LT pour utiliser les paramètres officiels (api.php, key, type)
-- Cela permet d'éviter les hangs dus à des paramètres incorrects et d'améliorer la précision des résultats.

UPDATE public.api_connectors
SET url_template = 'https://x4ltosint.fr/api.php?key={key}&type={type}&query={query}',
    results_path = 'results',
    last_status = 'Configuration X4LT mise à jour (API v2 officielle)'
WHERE active = true
  AND url_template LIKE 'https://x4ltosint.fr/%';
