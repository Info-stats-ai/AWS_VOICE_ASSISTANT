# Deploying Weekend Planner on Akash

Akash is a decentralized cloud. The same Docker image (Chainguard-based Node) runs the **Weekend Planner** app on the Akash Console — no heavy DevOps, no hyperscaler lock-in.

**Persistence:** the app uses **SQLite** under `.data/dealdive.db` by default. For production, **mount a volume** to that path or move to **Postgres** (see [docs/POSTGRES_MIGRATION.md](../docs/POSTGRES_MIGRATION.md)). Set **`REDIS_URL`** in the deployment env for shared cache, rate limits, and invite hot keys.

**Pitch:** *"The planner runs on decentralized compute — pair it with explicit user-consent social features and a tamper-evident audit trail."*

## Prerequisites

- A Docker Hub account (free) — or any public container registry
- An Akash Console account with the $100 free credits claimed (visit [console.akash.network](https://console.akash.network))
- Docker installed locally (`docker --version`)

## One-shot deploy (fastest path)

```bash
# from repo root
export DOCKERHUB_USER=<your-dockerhub-username>
scripts/akash-deploy.sh
```

That script:

1. Builds the Docker image using the Chainguard zero-CVE Node base
2. Pushes it to `docker.io/$DOCKERHUB_USER/dealdive:latest`
3. Generates `akash/deploy.generated.yaml` with the correct image reference
4. Prints the next steps to paste it into the Akash Console

## Manual steps (if you prefer)

### 1. Build the image

```bash
docker build -t $DOCKERHUB_USER/dealdive:latest .
```

### 2. Push to Docker Hub

```bash
docker login
docker push $DOCKERHUB_USER/dealdive:latest
```

### 3. Edit the SDL

Open `akash/deploy.yaml`, replace `YOUR_DOCKERHUB_USERNAME` with your actual Docker Hub username, and paste your real API keys into the `env:` block (or leave blank and set them via the Akash Console UI at deploy time).

### 4. Deploy via Akash Console

1. Go to [console.akash.network](https://console.akash.network) → **Deploy** → **Build your template**
2. Paste the contents of `akash/deploy.yaml` (or the generated file)
3. Click **Create Deployment** — wait for providers to bid (~10 sec)
4. Pick the cheapest provider → **Accept Bid**
5. In ~30 seconds your deployment goes live
6. Click **LEASES** tab → find the public URI → that's your deployed app URL

## Resource profile

- 1 vCPU, 1 GiB RAM, 2 GiB storage
- Exposes port 3000 as port 80 globally
- Estimated cost: **< $0.01/hr** on Akash vs **~$0.05/hr** on AWS Fargate

## Troubleshooting

**Bid never arrives.** Some providers don't support 1 GiB RAM on cheap tiers. Bump to 2 GiB in `profiles.compute.dealdive.resources.memory.size`.

**Image pull failed.** Make sure `docker push` succeeded and the image name in SDL matches exactly.

**App crashes on start.** Most likely missing env vars. Edit the deployment in the Akash Console → set the required keys → redeploy.

## Post-deploy demo line

> *"Weekend Planner is running on Akash — decentralized edge compute, with Redis and optional external graph routing for the same `/api/supergraph` contract."*
