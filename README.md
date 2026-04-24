# Weekend Planner (Weekend)

**Voice-first weekend recovery and coordination.** Suggest activities, find nearby places, invite people from **your** approved contacts, and keep an opt-in **availability** view — with a **hash-chained audit log** and **role-scoped** tools. Optional **DealDive**-style investment diligence is behind a feature flag for demos and backward compatibility.

The default product experience is the planner. Investment diligence is **not** the primary surface unless you set `FEATURE_DILIGENCE_ENABLED=true`.

---

## Current architecture (source of truth)

| Layer | What runs |
|-------|-----------|
| **Framework** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| **Primary APIs** | `POST /api/plan` (LLM + places), `POST /api/places`, `GET/POST` friends, invites, availability (see `app/api/`) |
| **Gateway (BFF)** | `GET`/`POST` `/api/supergraph` — JSON `operationName` + `variables` for tools when **no** router URL is set. |
| **WunderGraph Cosmo Router (local)** | `npm run cosmo:compose:docker` + `docker compose -f docker-compose.cosmo.yml up` → GraphQL on **:3002**. Set `COSMO_ROUTER_URL=http://127.0.0.1:3002/graphql` so `/api/supergraph` **proxies real GraphQL** to the router. See [`docs/COSMO_LOCAL.md`](docs/COSMO_LOCAL.md). |
| **Federation subgraphs (Next)** | `POST /api/subgraphs/{weekend,facebook,whatsapp,sms}` — Apollo Federation; **weekend** exposes `friendRecommendations` + health; channels remain **synthetic** fixtures. |
| **Calendar (synthetic + OAuth stub)** | `GET /api/calendar/status`, `GET /api/calendar/freebusy`, Google OAuth start/callback — see [`docs/GOOGLE_CALENDAR.md`](docs/GOOGLE_CALENDAR.md) and phase-2 architecture [`docs/PLANNER_PHASE2_ARCHITECTURE.md`](docs/PLANNER_PHASE2_ARCHITECTURE.md). |
| **Cache** | [`lib/cache.ts`](lib/cache.ts) — **Redis** when `REDIS_URL` is set, else **in-memory** (fine for `npm run dev`). **Use Redis in production** for shared rate limits, plan cache, and invite hot keys. Set `REDIS_REQUIRED_IN_PRODUCTION=true` in ops to flag missing Redis (the app still starts). |
| **Key namespace** | [`lib/redisKeys.ts`](lib/redisKeys.ts) — `wp:plan:*`, `wp:places:*`, `wp:rate:*`, `wp:invite:*` |
| **DB** | SQLite at `.data/dealdive.db` — OK for a **single** replica; mount a **volume** on Akash/Docker, or see [`docs/POSTGRES_MIGRATION.md`](docs/POSTGRES_MIGRATION.md) to scale out |
| **LLM** | Bedrock, OpenAI, or mock — [`lib/llm.ts`](lib/llm.ts), planner in [`lib/planner.ts`](lib/planner.ts) |
| **Voice** | Browser Web Speech + optional Vapi — [`app/components/VoiceButton.tsx`](app/components/VoiceButton.tsx), [`VapiCall.tsx`](app/components/VapiCall.tsx) |
| **Places** | OpenStreetMap Nominatim — [`lib/localGuide.ts`](lib/localGuide.ts) |
| **Container** | [Dockerfile](Dockerfile) on **Chainguard** Node images |
| **Deploy** | [akash/](akash/) SDL + [scripts/akash-deploy.sh](scripts/akash-deploy.sh) |

```text
User / Vapi
    → /api/plan, /api/places, …
    → or POST /api/supergraph  (same contract; optional COSMO_ROUTER_URL forward)
    → lib/cache (Redis or memory) · lib/db (SQLite) · lib/audit
```

---

## Quick start

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Open http://localhost:3000 — describe a weekend or say something like “we had plans but they fell through, what should we do?” The UI uses the **Solo / Host / Group admin** plan modes (internal roles: analyst / partner / compliance).

```bash
npm test      # vitest (e.g. cosmo bridge helpers)
npm run build
```

---

## Environment variables

See [`.env.local.example`](.env.local.example). Important:

| Var | Notes |
|-----|--------|
| `FEATURE_DILIGENCE_ENABLED` | `true` to expose DealDive `/api/dive`, TinyFish, Senso in config, and supergraph diligence ops. Default `false` for planner-first deploys. |
| `REDIS_URL` | **Recommended in production** — shared cache + rate limits + invite token cache. |
| `REDIS_REQUIRED_IN_PRODUCTION` | `true` / `1` so health checks or docs treat missing Redis as misconfiguration (non-fatal). |
| `COSMO_ROUTER_URL` | Optional — external router URL; `POST /api/supergraph` **proxies** the raw body. |
| `COSMO_ROUTER_API_KEY` / `WUNDERGRAPH_API_KEY` | Optional — server-only secret sent to the router (`Authorization: Bearer …` by default). Use `COSMO_ROUTER_AUTH_STYLE=raw` or `x-api-key` if your router expects a different shape. Prefer the **router / graph client token** from Cosmo for `COSMO_ROUTER_URL`, not necessarily the Studio org CLI key—see [`docs/COSMO_LOCAL.md`](docs/COSMO_LOCAL.md). |
| `npm run cosmo:publish:*` | Requires global or `npx` **`wgc`** CLI and auth; publishes `wundergraph/subgraphs/*.graphql` to subgraphs `contacts-facebook`, `contacts-whatsapp`, `contacts-sms`. |
| `PLAN_CACHE_TTL_SECONDS`, `PLACE_CACHE_TTL_SECONDS`, `RATE_LIMIT_*` | Tune planner and places. |
| `AWS_*` / `OPENAI_*` | Real LLM; otherwise mock. |
| `NEXT_PUBLIC_VAPI_*` | Vapi widget. |
| `NOMINATIM_USER_AGENT` | Polite Nominatim use. |

---

## Gateway: `/api/supergraph`

- **Default:** maps `operationName` to internal routes (e.g. `PlanGenerate` → `POST /api/plan`). See `GET /api/supergraph` and [`lib/supergraphOperations.ts`](lib/supergraphOperations.ts).
- **With `COSMO_ROUTER_URL`:** the request is **forwarded**; responses pass through. Same JSON contract for clients. If the router requires a token, set `COSMO_ROUTER_API_KEY` (never expose it as `NEXT_PUBLIC_*`).
- WunderGraph **Cosmo/Hub** are the **operational** story for a managed graph; this repo implements a **compatibility** gateway and an optional **proxy**.

Links: [Cosmo docs](https://cosmo-docs.wundergraph.com/overview) · [Hub](https://hub-docs.wundergraph.com/introduction) · [ConnectRPC tutorial](https://github.com/wundergraph/connectrpc-tutorial) (narrative for typed services).

---

## Optional: DealDive (investment diligence)

When `FEATURE_DILIGENCE_ENABLED=true`, legacy endpoints and supergraph operations (`DealDive`, `LocalGuide`, etc.) are available. The UI can show a small **Diligence (optional)** panel. This matches sponsor demos and the original “governed memo” story without making it the default product.

UI components for the old company grid and memo are kept under [`app/components/legacy/diligence/`](app/components/legacy/diligence/) (not wired to the main page).

---

## Defensible differentiators (planner + governance)

- **Hash-chained audit** — every meaningful action appends to [`lib/audit.ts`](lib/audit.ts)
- **Role-scoped tools** — [`lib/policy.ts`](lib/policy.ts) + `ROLE_TOOLS` in [`lib/types.ts`](lib/types.ts)
- **No creepy social** — friends/contacts/invites are **explicit**; no external social graph APIs
- **Model-neutral** — swap Bedrock / OpenAI / mock in the header

---

## Akash and persistence

- See [akash/README.md](akash/README.md).
- Set **`REDIS_URL`** and mount **persistent storage** for `.data` if you use SQLite, or plan **Postgres** per [`docs/POSTGRES_MIGRATION.md`](docs/POSTGRES_MIGRATION.md).

---

## License / attribution

Built at the April 2026 AWS × sponsor hackathon.  
Weekend + optional DealDive modules — hackathon / prototype quality; production hardening (Postgres, auth, SLOs) is a follow-on.

© 2026
