# Google Calendar integration (OAuth + free/busy)

This app is **synthetic-first**: [`GET /api/calendar/freebusy`](../app/api/calendar/freebusy/route.ts) returns **mock** busy blocks until you persist Google **refresh tokens** and swap the data source in code.

**Do not commit** `GOOGLE_CLIENT_SECRET`, refresh tokens, or authorization codes to git. On **Akash**, use provider secrets / sealed env — not the image filesystem alone.

## What works in this repo (v0)

| Step | Endpoint / behavior |
|------|---------------------|
| Status | `GET /api/calendar/status?userId=u_omkar` — OAuth env readiness + optional display email **hint** from env (not from Google until linked). |
| Synthetic free/busy | `GET /api/calendar/freebusy?userId=…&from=2026-04-20&to=2026-04-27&timeZone=America/Los_Angeles` — deterministic demo busy blocks; cached under Redis key `wp:calendar:freebusy:…` (see [`lib/redisKeys.ts`](../lib/redisKeys.ts)). |
| OAuth start | `GET /api/calendar/oauth/google/start?userId=…` — **partner** role only; redirects to Google when `GOOGLE_*` env vars are set. |
| OAuth callback | `GET /api/calendar/oauth/google/callback?code=…&state=…` — verifies `state` in Redis, exchanges code for tokens, **does not store refresh token yet** (see response JSON). |

## Google Cloud Console setup

1. Create a project (or reuse).
2. **APIs & Services → OAuth consent screen** — External (or Internal for Workspace), add scopes: `openid`, `email`, `profile`, `https://www.googleapis.com/auth/calendar.readonly`.
3. **Credentials → Create OAuth client ID** — type **Web application**.
4. Authorized redirect URI must **exactly** match `GOOGLE_REDIRECT_URI`, e.g.  
   `https://your-domain.com/api/calendar/oauth/google/callback`  
   or local: `http://localhost:3000/api/calendar/oauth/google/callback`

## Environment variables

See [`.env.local.example`](../.env.local.example). Required for OAuth:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`

Optional:

- `GOOGLE_OAUTH_SCOPES` — override default readonly calendar scope string.
- `CALENDAR_DEFAULT_TIMEZONE` — IANA tz for synthetic generation and hints.
- `NEXT_PUBLIC_CALENDAR_DISPLAY_EMAIL` — **UI hint only** (e.g. your Gmail address for labels). Does **not** authenticate; Google returns the real primary email after consent.
- `CALENDAR_OAUTH_DEV_EXPOSE_TOKENS=true` — **local dev only**; callback JSON may include tokens. **Never** enable in production.

## Your Gmail (`live.onkar@gmail.com`)

You **log in with that Google account** in the browser during OAuth consent. The app learns the email from Google’s token/profile **after** a successful link — it must **not** be hardcoded in the repository. Optionally set `NEXT_PUBLIC_CALENDAR_DISPLAY_EMAIL=live.onkar@gmail.com` in **`.env.local`** (gitignored) for UI copy only.

## Next implementation steps (not done in v0)

1. **Durable token storage** — add columns or table `calendar_connections(user_id, provider, refresh_token_encrypted, access_token, expiry, scopes, created_at)` in Postgres (recommended on Akash); Redis alone is wrong for long-lived secrets.
2. **Google Calendar API** — `calendar.freebusy.query` and/or `events.list` with `timeMin`/`timeMax`, respect `timeZone`.
3. **Revocation handling** — detect 401/invalid_grant, mark connection error, clear caches.
4. **Planner merge** — pass free/busy windows into [`lib/planner.ts`](../lib/planner.ts) Bedrock prompts (availability-aware suggestions).
5. **UI** — small card: disconnected / oauth ready / live, with CTA “Connect Google” calling the start URL for partner users.

## Supergraph

`CalendarStatus` and `CalendarFreeBusy` are routed via [`app/api/supergraph/route.ts`](../app/api/supergraph/route.ts) like other planner ops.
