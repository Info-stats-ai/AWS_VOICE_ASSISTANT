# WunderGraph migration (practical)

## What exists

- **BFF:** `POST /api/supergraph` with `operationName` + `variables` JSON.
- **Optional external router:** `COSMO_ROUTER_URL` forwards the same body (Phase A bridge).
- **Optional router auth:** `COSMO_ROUTER_API_KEY` or `WUNDERGRAPH_API_KEY` (server-only); `COSMO_ROUTER_AUTH_STYLE` = `bearer` \| `raw` \| `x-api-key`. Cosmo **Studio organization API keys** (`cosmo_…`) are often for **CLI / control plane** (`wgc`); the **GraphQL router** may instead expect a **router token** from your graph settings—match the header style your deployment documents.
- **Federation channel subgraphs (synthetic):** Apollo Federation v2.3 subgraphs served by Next at `POST /api/subgraphs/facebook`, `POST /api/subgraphs/whatsapp`, `POST /api/subgraphs/sms` — SDL in [`wundergraph/subgraphs/`](../wundergraph/subgraphs/). These back **Cosmo composition** for Facebook-style, WhatsApp-style, and SMS-style **fixtures only** (see [`docs/COSMO_LOCAL.md`](./COSMO_LOCAL.md)).
- **Operation list:** `getSupergraphOperationNames()` in `lib/supergraphOperations.ts`.

## What “real WunderGraph” means here

Running **WunderGraph Cosmo** (or OSS) as a **separate** process that:

1. Exposes GraphQL (or Connect) to clients.
2. Resolves fields by HTTP to **subgraphs** — which can initially be **this same Next app** (`https://your-deploy/api/...`) or split microservices later.

## Migration steps

1. **Freeze the contract** — treat `operations.graphql` in `/wundergraph` as the source of truth for operation names and variable shapes.
2. **Stand up Cosmo** in your infra (or WunderGraph Cloud) with subgraphs pointing at:
   - `/api/plan`, `/api/places`, `/api/outreach/preview`, etc., and/or
   - Channel fixtures: `/api/subgraphs/facebook`, `/api/subgraphs/whatsapp`, `/api/subgraphs/sms`, or
   - Thin adapter services that proxy to those routes.
3. **Point clients at Cosmo** — set `COSMO_ROUTER_URL` to the Cosmo router URL (see [`COSMO_LOCAL.md`](./COSMO_LOCAL.md) for router token + `wgc` flow); keep Next’s `/api/supergraph` as a dev fallback or remove after cutover.
4. **CI composition checks** — add Cosmo schema checks when subgraphs diverge.

## Why not embed the full router inside Next?

Cosmo expects a **router + subgraph fleet** lifecycle (composition, tracing). Embedding the full engine inside `next dev` adds weight and duplicate concerns. The staged path keeps **one JSON contract** while you externalize the router.
