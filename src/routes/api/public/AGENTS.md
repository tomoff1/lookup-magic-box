# Public API v1
- `/api/public/v1/search` checks the key (`api_key_peek`) and active modules before `api_key_consume`, and refunds via `api_key_refund` when every source fails, so callers pay only for searches that ran.
- Errors always use `{ success:false, error, code, request_id }` from `src/lib/public-api.ts`; `/docs` and `openapi.json` read the same tables so docs cannot drift.
