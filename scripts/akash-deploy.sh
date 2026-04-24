#!/usr/bin/env bash
#
# DealDive → Akash one-shot build + push + SDL generate.
#
# Usage:
#   export DOCKERHUB_USER=yourname
#   scripts/akash-deploy.sh
#
set -euo pipefail

if [[ -z "${DOCKERHUB_USER:-}" ]]; then
  echo "ERROR: set DOCKERHUB_USER=<your dockerhub username> first"
  exit 1
fi

IMAGE="docker.io/${DOCKERHUB_USER}/dealdive:latest"
OUT="akash/deploy.generated.yaml"

echo "▶ Building $IMAGE (Chainguard zero-CVE base)"
docker build -t "$IMAGE" .

echo "▶ Pushing $IMAGE"
docker push "$IMAGE"

echo "▶ Generating $OUT"
sed "s|docker.io/YOUR_DOCKERHUB_USERNAME/dealdive:latest|$IMAGE|" \
  akash/deploy.yaml > "$OUT"

echo ""
echo "✔ Done."
echo ""
echo "Next:"
echo "  1. Open https://console.akash.network"
echo "  2. Click Deploy → Build your template"
echo "  3. Paste the contents of $OUT"
echo "  4. (Optional) Set real env values (AWS_BEARER_TOKEN_BEDROCK, etc.)"
echo "  5. Create deployment → accept a bid → watch it go live"
echo ""
