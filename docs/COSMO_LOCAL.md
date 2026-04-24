# Cosmo local setup (federated graph + channel subgraphs + weekend core)

This app exposes **Apollo Federation subgraphs** over Next.js. Social channel data is **synthetic only** — not real Facebook / WhatsApp / SMS — shaped for composition in [WunderGraph Cosmo](https://cosmo-docs.wundergraph.com/overview).

## OSS router locally (no Cosmo Cloud control plane)

Use [`wgc router compose`](https://cosmo-docs.wundergraph.com/cli/router/compose) with the checked-in graph specs under `wundergraph/cosmo/`:

```bash
# From repo root — subgraph SDL is read from disk; Next must be up for runtime subgraph calls.
npm run cosmo:compose:local     # writes wundergraph/cosmo/router.execution.local.json
npm run cosmo:compose:docker    # host.docker.internal URLs for the Docker router
```

Start the **WunderGraph Cosmo Router** (GraphQL on port **3002**):

```bash
docker compose -f docker-compose.cosmo.yml up
```

Then point the Next BFF proxy at the router:

```bash
export COSMO_ROUTER_URL=http://127.0.0.1:3002/graphql
npm run dev
```

`POST /api/supergraph` forwards raw GraphQL to the router when `COSMO_ROUTER_URL` is set. Example query:

```bash
curl -sS http://127.0.0.1:3002/graphql \
  -H 'content-type: application/json' \
  -d '{"query":"query { weekendHealth }"}'
```

## Endpoints (with `npm run dev`, default port 3000)

| Subgraph (compose name) | HTTP POST URL | Root fields |
|-------------------------|----------------|------------|
| `weekend-core` | `http://localhost:3000/api/subgraphs/weekend` | `weekendHealth`, `friendRecommendations` |
| `contacts-facebook` | `http://localhost:3000/api/subgraphs/facebook` | `facebookSyntheticProfiles` |
| `contacts-whatsapp` | `http://localhost:3000/api/subgraphs/whatsapp` | `whatsappSyntheticContacts` |
| `contacts-sms` | `http://localhost:3000/api/subgraphs/sms` | `smsSyntheticContacts` |

Example body:

```json
{
  "query": "query($s: String, $l: Int) { facebookSyntheticProfiles(seed: $s, limit: $l) { id displayName dataMode } }",
  "variables": { "s": "demo", "l": 3 }
}
```

SDL on disk (used for `wgc subgraph publish` and by the server): `wundergraph/subgraphs/{facebook,whatsapp,sms}.graphql`.

## Prerequisites

1. [Cosmo CLI](https://cosmo-docs.wundergraph.com/cli/intro): `npm install -g wgc@latest` (or use `npx wgc`).
2. `wgc auth login` and confirm org/namespace (`wgc auth whoami`).

## 1. Federated graph (router URL)

Pick a graph name that does not collide with existing graphs (example: `weekend-production`). The **routing URL** is where your **Cosmo router** listens (local example below).

```bash
npx wgc federated-graph create weekend-production \
  --namespace default \
  --routing-url http://localhost:3002/graphql
```

Do **not** add `--label-matcher` unless every subgraph you publish carries matching labels; otherwise composition can fail.

## 2. Create subgraphs (point at this Next app)

After `npm run dev` is running on port 3000:

```bash
npx wgc subgraph create contacts-facebook \
  --namespace default \
  --routing-url http://localhost:3000/api/subgraphs/facebook

npx wgc subgraph create contacts-whatsapp \
  --namespace default \
  --routing-url http://localhost:3000/api/subgraphs/whatsapp

npx wgc subgraph create contacts-sms \
  --namespace default \
  --routing-url http://localhost:3000/api/subgraphs/sms
```

For Akash or staging, replace the host with your public origin.

## 3. Publish SDL

From the repo root (same versions as in `package.json`):

```bash
npm run cosmo:publish:facebook
npm run cosmo:publish:whatsapp
npm run cosmo:publish:sms
```

Adjust flags if your `wgc` version uses different option names (`wgc subgraph publish --help`).

## 4. Router token and router process

Create a router token for the federated graph (Cosmo Studio or `wgc router token create …`), then run the Cosmo router (e.g. Docker) on port **3002** with `GRAPH_API_TOKEN` set. Point the app’s supergraph proxy at that router:

- `COSMO_ROUTER_URL=http://localhost:3002/graphql`
- `COSMO_ROUTER_API_KEY` = router client token if required (see [README](../README.md) and `.env.local.example`).

See [WUNDERGRAPH.md](./WUNDERGRAPH.md) for how `POST /api/supergraph` coexists with `COSMO_ROUTER_URL`.

## Troubleshooting

| Symptom | Likely cause |
|---------|----------------|
| `401` / `403` on router | Wrong or missing router/API key; try `COSMO_ROUTER_AUTH_STYLE=raw` vs `bearer`. |
| Composition errors | Subgraph URL unreachable from Cosmo (localhost vs public URL); or mismatched `wgc` namespace/graph names. |
| “Duplicate graphql” in Vitest | Fixed in-repo via `createRequire` in `lib/subgraphs/channelSubgraph.ts`; run `npm test`. |

## Smoke test (curl)

```bash
curl -sS http://localhost:3000/api/subgraphs/facebook \
  -H 'content-type: application/json' \
  -d '{"query":"{ _service { sdl } }"}' | head -c 400
```

You should see SDL containing `facebookSyntheticProfiles`.
