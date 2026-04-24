# DealDive — governed AI diligence agent
# Base images: Chainguard zero-CVE Node.js (https://chainguard.dev)
# Pitch: we're a security-sensitive product shipped on secure-by-default images.

# ---------- builder ----------
FROM cgr.dev/chainguard/node:latest-dev AS builder
USER root
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ---------- runner ----------
FROM cgr.dev/chainguard/node:latest AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1

COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/next.config.ts ./next.config.ts
RUN mkdir -p /app/.data

EXPOSE 3000
USER node
CMD ["node_modules/.bin/next", "start", "-p", "3000"]
