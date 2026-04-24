# WunderGraph / Cosmo bridge

This folder documents the **graph contract** that maps to the Next.js BFF at `POST /api/supergraph`.

## Current state (staged migration)

1. **Today:** The Next.js route [`app/api/supergraph/route.ts`](../app/api/supergraph/route.ts) implements the same **operationName + variables** contract as a Cosmo router would expose. Operations are listed in [`lib/supergraphOperations.ts`](../lib/supergraphOperations.ts).

2. **Optional proxy:** Set `COSMO_ROUTER_URL` to forward the raw POST body to a **real** WunderGraph Cosmo router or OSS gateway without changing clients.

3. **Next:** Import [`operations.graphql`](./operations.graphql) (or equivalent) into a WunderGraph Cosmo project so subgraphs (`planner`, `places`, `contacts`, `outreach`, `imports`, …) become independently deployable HTTP services. The Next handlers remain valid subgraph implementations during migration.

4. **Channel subgraphs (live in this repo):** Federation SDL + resolvers for synthetic channel-specific rosters — register in Cosmo as `contacts-facebook`, `contacts-whatsapp`, `contacts-sms` with routing URLs under `/api/subgraphs/*`. See [`docs/COSMO_LOCAL.md`](../docs/COSMO_LOCAL.md) and npm scripts `cosmo:publish:*`.

## Files

- [`operations.graphql`](./operations.graphql) — Operation-centric schema sketch aligned with the BFF (not executed by Next by default).
- [`subgraphs/facebook.graphql`](./subgraphs/facebook.graphql), [`subgraphs/whatsapp.graphql`](./subgraphs/whatsapp.graphql), [`subgraphs/sms.graphql`](./subgraphs/sms.graphql) — Apollo Federation subgraph SDL (`wgc subgraph publish --schema …`).

See also [`docs/WUNDERGRAPH.md`](../docs/WUNDERGRAPH.md).
