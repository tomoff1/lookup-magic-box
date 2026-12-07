<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Presentation
- Public module status uses the provider's fixed status endpoint, matched only to configured active modules; unavailable or missing provider observations stay unknown rather than reusing successful search history.
- Keep the comeback announcement in the public index route and shared navigation; it is informational, not an access restriction, so existing account and search flows remain available.
- Express the shared monochrome identity through semantic global tokens so all existing pages inherit the same theme without changing business logic.

## Access control
- Daily bonus distributions use a service-only ledger keyed by profile and local date, so retries cannot grant twice and users cannot alter eligibility.
- Loyalty state (module favorites and daily login streaks) lives in `public.user_loyalty` with read-only user access; mutations go through `SECURITY DEFINER` RPCs (`set_favorite_modules`, `claim_daily_streak`) so users cannot self-edit streak counts or double-claim daily rewards.
- Public community pages (`/classement`, `/actualites`) read exclusively through `SECURITY DEFINER` RPCs (`public_weekly_leaderboard`, `public_announcements_feed`) that project sanitized handles and announcements without exposing emails, queries, or admin IDs.
- Public administrator presence is exposed only by the boolean-only `public_admin_status` RPC; website heartbeats require an active administrator and expire after 90 seconds, while Telegram activity expires after five minutes, keeping personal data and page-view counts private.
- Enforce administrator-only access to `public.data_sources` through the existing role-scoped RLS policy; unrestricted authenticated SELECT policies would expose source configuration to ordinary accounts.
- All signed-in server functions use the app-owned active-account middleware layered over generated authentication, so suspensions block existing tokens without modifying generated integrations.
- Mount session isolation once at the root and scope personal query keys by user ID, so account switches cannot reuse private data or local page state.
- Write account suspensions through the server-only client after caller-scoped administrator validation; protected profile columns intentionally deny ordinary authenticated writes.
- Enforce anti-fake-account signup checks (disposable-domain rejection, 24h hashed-IP rate limit in service-only `signup_attempts`, and anti-bot challenge) server-side in `checkSignupGuard`, and restrict legacy pseudo-only accounts to login only.

- Administrator actions that grant credits, quotas, gifts or discounts reject the acting administrator as target, on the site and in the Telegram bot, so no single administrator can reward themselves.
- Sign-in failures are counted per account and request origin and always answer with one generic message, so outsiders can neither lock an account nor learn its lockout state.
- OxaPay orders are created server-side only and credited only after re-reading the invoice from OxaPay (order id, EUR amount, paid status); the callback body is never trusted because the gateway hides the HMAC key.
- Payment approval re-checks the order against the code catalog, because order rows are member-written and must not decide credited amounts.

- `private.has_role` is false for suspended accounts.

## SEO
- Canonical, og:url and sitemap origins come from `getSiteOrigin`, which only echoes allow-listed public hosts, so preview hosts never get indexed.
- Referral-abuse flagging uses `summarizeReferrers` with the database caps, so display and enforcement match.

## Maintenance mode
- Keep the maintenance switch in the single-row `public.site_settings` table and gate it once in `__root`, always leaving `/auth` and `/reset-password` open so an administrator can always sign in and lift the maintenance.

## Database-paused fallback
- When the database is unreachable, the Telegram bot keeps menus alive but searches are administrator-only, because bans and credits cannot be checked; never widen this to members.
- Admin-issued signed API keys (`ldb_t1_`) carry their own expiry and verify without the database; they have no revocation, so keep durations short and the in-memory hourly cap in place.
- Fallback provider credentials come only from a server secret, never from migrations or code.
- BrixHub connector rows are called through the linked gateway connection, never with a key stored in the row, so the provider key stays out of the database.

## Member tools
- Keep checkout presentation in the shared payment modal, with method selection, payment instructions and pending confirmation; payment approval remains server-enforced so a UI confirmation never grants credits.
- Support conversations are owner-scoped and administrator-readable; all mutations use active-account RPCs so private tickets cannot be accessed through another account.
- Credit gifts and Discord awards use service-only idempotency ledgers, including a permanent Discord identity ledger, to prevent retry and account-switch rewards.
- External account linking uses expiring hashed tokens; Discord additionally binds OAuth state to an HTTP-only cookie and never persists provider tokens.
- Discord guild joins require per-server, single-use member consent bound into the stored OAuth state hash; preflight the bot/application and target guild, and revoke tokens in finally so no later administrator transfer is possible.
- OAuth callbacks that change cookies return a new mutable Response with a Location header, not Response.redirect, because TanStack merges cookie headers during finalization.
- Anonymous own-address checks require an encrypted, short-lived email ownership proof and return only a presence summary so public checks cannot expose personal records.
- Home-screen installation is manifest-only with local icons and no caching worker because offline behavior was not requested.
- Personal Telegram notifications are opt-in, claimed atomically and checked against current preferences and active accounts before sending; the shared hourly monitor handles module recovery once.
- Theme preference is browser-local and applied after hydration through semantic global token overrides so dark remains the default.
- The Discord footprint queries only the caller's own OAuth-linked Discord ID, never an input, so it cannot look up other people.
- Public member reviews read exclusively through `SECURITY DEFINER` RPC `public_member_reviews` (sanitized handles, approved non-banned rows only), while member submissions reset to pending and require administrator approval in `public.member_reviews`.
