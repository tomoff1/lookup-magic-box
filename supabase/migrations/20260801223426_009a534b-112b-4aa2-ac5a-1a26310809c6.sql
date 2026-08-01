INSERT INTO public.api_connectors (name, category, method, url_template, api_key, key_location, key_param, results_path, active)
VALUES
 ('BrixHub', 'all', 'GET', 'https://brixhub.cc/api/v1/search?query={query}', 'brix_Mb9ir6lIshibx-afu1ygchdMJD6PIZ5dew0Dofph8YV2Sr1b', 'bearer', 'Authorization', 'data', true),
 ('SeeKnow', 'all', 'GET', 'https://see-know.ru/api/v1/search?query={query}', 'seek-faecf30513dcede3e06dcca2edc04ad339416b2f99fa32a3', 'header', 'X-API-Key', 'data', true),
 ('Lookup2BZ', 'all', 'GET', 'https://api.lookup2bz.xyz/api/v1/search?query={query}', 'c257c871d432251536003dea86eace46', 'header', 'X-API-Key', 'data', true)
ON CONFLICT DO NOTHING;