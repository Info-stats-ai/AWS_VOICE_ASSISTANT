# Planner phase 2 — architecture (WunderGraph, outreach, synthetic, Google Calendar)

This document is the **execution-oriented** companion to the product spec. Paths are relative to repo root [`AWS_VOICE_ASSISTANT/`](../).

---

## 1. What exists now

| Area | Location / behavior |
|------|----------------------|
| Next.js App Router + TS + Tailwind | `app/`, `tailwind` config |
| Voice + transcript | `app/components/VoiceButton.tsx`, `VapiCall.tsx`, `app/page.tsx` |
| Dual screen + spoken contract | [`lib/voiceContract.ts`](../lib/voiceContract.ts) — `DualAssistantResponse` |
| Bedrock / planner | [`lib/planner.ts`](../lib/planner.ts), `POST /api/plan` |
| Redis + in-memory cache | [`lib/cache.ts`](../lib/cache.ts), [`lib/redisKeys.ts`](../lib/redisKeys.ts) |
| Audit | [`lib/audit.ts`](../lib/audit.ts), `GET /api/audit`, [`app/components/AuditTrail.tsx`](../app/components/AuditTrail.tsx) |
| Policy | [`lib/policy.ts`](../lib/policy.ts), `ROLE_TOOLS` in [`lib/types.ts`](../lib/types.ts) |
| Supergraph BFF + optional Cosmo proxy | [`app/api/supergraph/route.ts`](../app/api/supergraph/route.ts), [`lib/cosmoBridge.ts`](../lib/cosmoBridge.ts) |
| Outreach (synthetic) | [`lib/outreach/`](../lib/outreach/), `POST /api/outreach/preview`, `simulate`, import preview |
| Channel subgraphs (GraphQL, synthetic) | `POST /api/subgraphs/{facebook,whatsapp,sms}`, [`wundergraph/subgraphs/`](../wundergraph/subgraphs/) |
| Cosmo local docs | [`docs/COSMO_LOCAL.md`](./COSMO_LOCAL.md), [`docs/WUNDERGRAPH.md`](./WUNDERGRAPH.md) |

---

## 2. What needs to change (high level)

1. **WunderGraph / Cosmo** — Keep `/api/supergraph` as **BFF + transitional proxy**; expand federated subgraphs and `wgc` publish until router becomes source of truth (already staged in docs).
2. **Rich synthetic** — Unify IG / WA / SMS personas, message history, invite behavior, weekend prefs, channel ranking (new module; subgraphs can consume later).
3. **Google Calendar** — OAuth + token storage (durable DB on Akash), Calendar API free/busy + event list, **synthetic-first** until linked.
4. **Response contract** — Extend `DualAssistantResponse` with optional `metadata` (confidence, calendar mode, channels).
5. **Redis** — Calendar preview, OAuth state, free/busy cache TTLs (see §8).
6. **Imports** — Already dry-run CSV/JSON; extend mapping table for Google-derived contacts (future).

---

## 3. Migration strategy (`/api/supergraph` → real WunderGraph)

**Order (do not skip):**

1. **Freeze contracts** — `operationName` + `variables` in [`lib/supergraphOperations.ts`](../lib/supergraphOperations.ts) and Cosmo subgraph SDL stay aligned.
2. **Router in dev** — Cosmo router on `:3002`, subgraphs on Next `:3000` ([`docs/COSMO_LOCAL.md`](./COSMO_LOCAL.md)).
3. **Set `COSMO_ROUTER_URL`** — Next proxies POST body to router; validate same responses in UI/Vapi.
4. **Add operations incrementally** — e.g. `CalendarStatus`, `CalendarFreeBusy` mapped to Next routes until subgraphs own them.
5. **Cutover** — When all ops are served by Cosmo with parity, optionally retire internal routing for those ops only (never big-bang unless tested).

---

## 4. Domain model (entities)

| Entity | Responsibility |
|--------|----------------|
| **UnifiedContact** | `id`, `displayName`, `provenance` (`synthetic` \| `imported`), `sourceAttribution?`, channel profiles (see below). |
| **InstagramProfile** | `handle`, `dmAvailable`, `lastDmSummary`, `socialEnergyScore`, … (synthetic module). |
| **WhatsappProfile** | `waAccountLabel`, `reachability`, `seenRateScore`, `formalityPreference`, … |
| **SmsProfile** | `maskedPhone`, `smsOptIn`, `shortMessagePreference`, … |
| **OutreachAttempt** | `id`, `channel`, `templateId`, `bodyPreview`, `status` (queued/sent/delivered/seen/failed), `mock: true`. |
| **ImportBatch** | dry-run rows, validation errors, dedupe keys (existing import preview). |
| **CalendarConnection** | `userId`, `provider: 'google'`, `status: disconnected \| connected \| revoked_error`, `primaryEmailHint?` (never required for synthetic). |
| **BusyBlock** | `start`/`end` ISO, `timezone`, `source: synthetic \| google`. |
| **PlannerContext** | merges places + contacts + calendar free windows for Bedrock prompts (future `lib/plannerContext.ts`). |

---

## 5. API / WunderGraph operations (additive)

| operationName | Method | Internal route | Notes |
|---------------|--------|----------------|-------|
| `CalendarStatus` | GET | `/api/calendar/status` | Synthetic vs live, OAuth configured flags. |
| `CalendarFreeBusy` | GET | `/api/calendar/freebusy` | Query: `userId`, `from`, `to` — synthetic until Google linked + tokens stored. |
| (existing) | … | … | Planner, outreach, import, subgraphs unchanged. |

GraphQL subgraphs for calendar can be added later (`contacts-*` pattern).

---

## 6. Synthetic data strategy

- **Single seed** per user/session for reproducible demos (`hashSeed` pattern in [`lib/channelSynthetic/rng.ts`](../lib/channelSynthetic/rng.ts)).
- **Layer A** — Channel GraphQL subgraphs (Facebook/Messenger flavor, WhatsApp, SMS) — already in `wundergraph/subgraphs/*.graphql` + generators.
- **Layer B** — **Rich roster** — [`lib/syntheticSocial/`](../lib/syntheticSocial/) (this phase): IG/WA/SMS profiles, synthetic **message threads**, **outreach events**, **availability windows**, **invite acceptance** scores, **weekend prefs**, **channel ranking**.
- **Layer C** — **Synthetic calendar** — [`lib/calendar/syntheticFreeBusy.ts`](../lib/calendar/syntheticFreeBusy.ts): busy blocks + `calendarBusynessScore` for planner hints; replaced by Google free/busy when live.

All synthetic payloads carry `provenance: "synthetic"` or `dataMode: "synthetic"` at API boundary.

---

## 7. Google Calendar integration (design)

**See dedicated steps:** [`docs/GOOGLE_CALENDAR.md`](./GOOGLE_CALENDAR.md).

Summary:

- **OAuth 2.0** web flow: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (must match Google Cloud Console).
- **Scopes** (typical): `https://www.googleapis.com/auth/calendar.readonly` first; expand later with consent.
- **State** — random string stored in Redis `wp:calendar:oauth:state:{state}` (10 min TTL) with `userId`.
- **Callback** — exchange `code` for tokens; **persist refresh_token** in durable store (Postgres recommended on Akash; Redis-only is **not** durable for secrets).
- **APIs** — CalendarList, Freebusy, Events.list with `timeMin`/`timeMax` and `timeZone`.
- **Revocation** — mark connection `revoked_error`, clear cached free/busy, audit `calendar.oauth.revoked`.
- **UI** — show connected email from token profile or `CALENDAR_DISPLAY_EMAIL` hint only; never commit real email to git.

Your account **live.onkar@gmail.com** is the Google identity you log in with during OAuth; it is **not** stored in the repository.

---

## 8. Redis key design (additions)

| Key | Payload | TTL | Invalidation |
|-----|---------|-----|--------------|
| `wp:calendar:oauth:state:{state}` | `{ userId, createdAt }` | 600s | One-time use at callback |
| `wp:calendar:freebusy:{userId}:{from}:{to}` | JSON busy blocks | `CALENDAR_FREEBUSY_CACHE_SECONDS` (default 300) | New OAuth link, user “refresh”, or TTL |
| `wp:calendar:preview:{userId}:{sessionId}` | Dry-run calendar import snapshot | `CALENDAR_PREVIEW_TTL_SECONDS` (default 900) | After confirm or TTL |
| `wp:spoken:summary:{hash}` | short spoken string | optional 3600 | plan change |

Fallback: same as existing cache — memory when `REDIS_URL` unset.

---

## 9. File-by-file implementation plan (ordered)

| Step | File | Action |
|------|------|--------|
| 1 | [`lib/voiceContract.ts`](../lib/voiceContract.ts) | Add optional `metadata` on `DualAssistantResponse`. |
| 2 | [`lib/redisKeys.ts`](../lib/redisKeys.ts) | Add calendar keys + TTL getters. |
| 3 | [`lib/calendar/types.ts`](../lib/calendar/types.ts) | Connection + busy block types. |
| 4 | [`lib/calendar/syntheticFreeBusy.ts`](../lib/calendar/syntheticFreeBusy.ts) | Seed-based busy + free windows. |
| 5 | [`lib/calendar/index.ts`](../lib/calendar/index.ts) | Re-exports. |
| 6 | [`lib/syntheticSocial/types.ts`](../lib/syntheticSocial/types.ts) | IG/WA/SMS rich types + message history + outreach events. |
| 7 | [`lib/syntheticSocial/generate.ts`](../lib/syntheticSocial/generate.ts) | `generateSyntheticSocialRoster(seed)`. |
| 8 | [`app/api/calendar/status/route.ts`](../app/api/calendar/status/route.ts) | GET status + flags. |
| 9 | [`app/api/calendar/freebusy/route.ts`](../app/api/calendar/freebusy/route.ts) | GET synthetic (+ cache). |
| 10 | [`app/api/calendar/oauth/google/start/route.ts`](../app/api/calendar/oauth/google/start/route.ts) | Redirect to Google if env OK. |
| 11 | [`app/api/calendar/oauth/google/callback/route.ts`](../app/api/calendar/oauth/google/callback/route.ts) | State verify + token exchange; **no durable token store in v0** (audit + response message). |
| 12 | [`lib/types.ts`](../lib/types.ts) | Policy tools + audit event types for calendar. |
| 13 | [`app/components/AuditTrail.tsx`](../app/components/AuditTrail.tsx) | Icons for new audit types. |
| 14 | [`lib/supergraphOperations.ts`](../lib/supergraphOperations.ts) + [`app/api/supergraph/route.ts`](../app/api/supergraph/route.ts) | `CalendarStatus`, `CalendarFreeBusy`. |
| 15 | [`app/api/config/route.ts`](../app/api/config/route.ts) | Expose `calendarGoogleOAuthConfigured`, `calendarSyntheticDefault`. |
| 16 | [`.env.local.example`](../.env.local.example) | Google + calendar TTL vars; optional display email. |
| 17 | [`docs/GOOGLE_CALENDAR.md`](./GOOGLE_CALENDAR.md) | OAuth + security notes. |

---

## 10. Code (first pass)

Implemented in the same commit as this file: calendar routes, synthetic free/busy, `syntheticSocial` module, contract + Redis + supergraph wiring, docs.
