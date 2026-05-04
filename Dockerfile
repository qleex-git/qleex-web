# ── Build stage ───────────────────────────────────────────────────────
# Builder digest pinned (W12.D #10 supply-chain hardening). Совпадает с
# runtime digest ниже — общий node:22-alpine index. Renovate bumps both.
FROM node:22-alpine@sha256:8ea2348b068a9544dae7317b4f3aafcdc032df1647bb7d768a05a5cad1a7683f AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG NEXT_PUBLIC_API_URL=""
ARG NEXT_PUBLIC_CLIENT_HOST=""
ARG NEXT_PUBLIC_MASTER_HOST=""
ARG NEXT_PUBLIC_ADMIN_HOST=""
ARG NEXT_PUBLIC_SUPPORT_HOST=""
ARG NEXT_PUBLIC_CLIENT_URL=""
ARG NEXT_PUBLIC_MASTER_URL=""
ARG NEXT_PUBLIC_ADMIN_URL=""
ARG NEXT_PUBLIC_SUPPORT_URL=""
ARG NEXT_PUBLIC_SENTRY_DSN=""
ARG NEXT_PUBLIC_GA4_ID=""
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
ARG NEXT_PUBLIC_COMMIT_SHA=""

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_CLIENT_HOST=$NEXT_PUBLIC_CLIENT_HOST \
    NEXT_PUBLIC_MASTER_HOST=$NEXT_PUBLIC_MASTER_HOST \
    NEXT_PUBLIC_ADMIN_HOST=$NEXT_PUBLIC_ADMIN_HOST \
    NEXT_PUBLIC_SUPPORT_HOST=$NEXT_PUBLIC_SUPPORT_HOST \
    NEXT_PUBLIC_CLIENT_URL=$NEXT_PUBLIC_CLIENT_URL \
    NEXT_PUBLIC_MASTER_URL=$NEXT_PUBLIC_MASTER_URL \
    NEXT_PUBLIC_ADMIN_URL=$NEXT_PUBLIC_ADMIN_URL \
    NEXT_PUBLIC_SUPPORT_URL=$NEXT_PUBLIC_SUPPORT_URL \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
    NEXT_PUBLIC_GA4_ID=$NEXT_PUBLIC_GA4_ID \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    NEXT_PUBLIC_COMMIT_SHA=$NEXT_PUBLIC_COMMIT_SHA

RUN npm run build

# ── Runtime stage ─────────────────────────────────────────────────────
# Pinned digest (verified 2026-04-28 от docker hub library/node).
# Renovate должен обновлять digest вместе с тегом — добавить renovate.json (W4).
FROM node:22-alpine@sha256:8ea2348b068a9544dae7317b4f3aafcdc032df1647bb7d768a05a5cad1a7683f
WORKDIR /app

ENV NODE_ENV=production

# Используем встроенного non-root user `node` (uid/gid 1000) из образа node:22-alpine.
# COPY с --chown=node:node чтобы dest-пути принадлежали node, не root.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

# Healthcheck (используется при `docker run` без orchestrator probes).
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -q -O- http://localhost:3000/healthz || exit 1

USER node
ARG NEXT_PUBLIC_COMMIT_SHA=""
LABEL org.opencontainers.image.revision=$NEXT_PUBLIC_COMMIT_SHA

EXPOSE 3000
CMD ["node", "server.js"]
