# Public API v1
- `/api/public/v1/search` checks the key (`api_key_peek`) and active modules before `api_key_consume`, and refunds via `api_key_refund` when every source fails, so callers pay only for searches that ran.
- Errors always use `{ success:false, error, code, request_id }` from `src/lib/public-api.ts`; `/docs` and `openapi.json` read the same tables so docs cannot drift.
- Per-key limits (allowed types, allowed IPs, calls per minute) are enforced after `api_key_peek` and before any credit is consumed; the per-minute count reads `api_key_usage`, so it holds across stateless workers.
- `api_key_usage` never stores the searched text (type, outcome, count and duration only, 30 days), because key holders' queries are private even from the usage view.
