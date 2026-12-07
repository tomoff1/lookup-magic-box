## Database-paused fallback
- When the database is unreachable, the Telegram bot keeps menus alive but searches are administrator-only, because bans and credits cannot be checked; never widen this to members.
- Admin-issued signed API keys (`ldb_t1_`) carry their own expiry and verify without the database; they have no revocation, so keep durations short and the in-memory hourly cap in place.
- Fallback provider credentials come only from a server secret, never from migrations or code.
- BrixHub connector rows are called through the linked gateway connection, never with a key stored in the row, so the provider key stays out of the database.
