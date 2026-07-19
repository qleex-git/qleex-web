# ── Build stage ───────────────────────────────────────────────────────
# Builder digest pinned (W12.D #10 supply-chain hardening). Совпадает с
# runtime digest ниже — общий node:22-alpine index. Renovate bumps both.
#
# REQUIRES BuildKit (`DOCKER_BUILDKIT=1` or buildx). The `npm ci` step
# below mounts the EMAIL_COMPONENTS_TOKEN secret (Phase 5 of ADR 0012)
# at /run/secrets/ — secret never bakes into image layers. Old non-
# BuildKit builds will silently fail at `npm ci` with HTTP 404 on
# the private git+https dep.
FROM node:22-alpine@sha256:8ea2348b068a9544dae7317b4f3aafcdc032df1647bb7d768a05a5cad1a7683f AS builder
WORKDIR /app

# git is required for `npm ci` to resolve the git+https dep on
# @qleex/email-components. node:22-alpine ships with `apk` but NOT git;
# install it before npm runs. Combined with the rm-cache cleanup so the
# layer stays small.
RUN apk add --no-cache git && rm -rf /var/cache/apk/*

COPY package.json package-lock.json ./

# BuildKit secret mount: token never lands in image history, never
# appears in `docker history`, never leaks via cached layers. The git
# config write goes to /tmp/git-config-email-components (scoped to this
# RUN layer only — wiped at layer end). After `npm ci` resolves the
# dep, the config file is deleted as part of the same shell command
# so even a partial failure leaves no residue.
RUN --mount=type=secret,id=EMAIL_COMPONENTS_TOKEN \
    set -eu; \
    if [ ! -s /run/secrets/EMAIL_COMPONENTS_TOKEN ]; then \
      echo "ERROR: EMAIL_COMPONENTS_TOKEN build secret missing." >&2; \
      echo "Pass via docker build --secret id=EMAIL_COMPONENTS_TOKEN,env=EMAIL_COMPONENTS_TOKEN" >&2; \
      echo "See qleex-web/.github/workflows/deploy-frontend.yml + docs/runbooks/email-components-upgrade.md" >&2; \
      exit 1; \
    fi; \
    GIT_CONFIG_GLOBAL=/tmp/git-config-email-components; \
    export GIT_CONFIG_GLOBAL; \
    TOKEN=$(cat /run/secrets/EMAIL_COMPONENTS_TOKEN); \
    git config -f "$GIT_CONFIG_GLOBAL" \
      "url.https://x-access-token:${TOKEN}@github.com/qleex-git/email-components.insteadOf" \
      "https://github.com/qleex-git/email-components"; \
    # npm normalises github git deps to ssh regardless of the lock's git+https
    # resolved URL, so also rewrite the ssh form (no ssh client in node:alpine).
    git config -f "$GIT_CONFIG_GLOBAL" --add \
      "url.https://x-access-token:${TOKEN}@github.com/qleex-git/email-components.insteadOf" \
      "ssh://git@github.com/qleex-git/email-components"; \
    npm ci; \
    rm -f "$GIT_CONFIG_GLOBAL"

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
ARG NEXT_PUBLIC_MAGIC_LINK_ENABLED=""
# Feature-flag build-args — all default "" (→ false). Drive each via the
# matching GitHub secret + deploy-frontend.yml build-arg. See
# Qleex/docs/runbooks/launch-feature-flags.md.
ARG NEXT_PUBLIC_PHONE_AUTH_ENABLED=""
ARG NEXT_PUBLIC_PHONE_MANAGEMENT_ENABLED=""
ARG NEXT_PUBLIC_IDENTITY_MANAGEMENT_ENABLED=""
ARG NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED=""
ARG NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED=""
ARG NEXT_PUBLIC_PAYMENTS_ENABLED=""
ARG NEXT_PUBLIC_FULL_CARD_ENABLED=""
ARG NEXT_PUBLIC_COMMIT_SHA=""
# Captcha: provider selector (none|yandex|turnstile; default "" → 'none',
# fail-safe) + the active provider's CLIENT key. See Qleex CaptchaService +
# launch-feature-flags.md. Both layers (FE provider, BE provider) must agree.
ARG NEXT_PUBLIC_CAPTCHA_PROVIDER=""
ARG NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY=""
# Search-engine ownership verification (rendered as <meta> by layout.tsx).
# Empty → no meta tag. Alternative: DNS-TXT / file verification (no build-arg
# needed). See docs/runbooks/seo-go-live.md.
ARG NEXT_PUBLIC_YANDEX_VERIFICATION=""
ARG NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=""
# Product feature-flag build-args (2026-06-24) — all default "" (→ false). Each gates a master/
# client UI surface and must agree with the matching backend app.<feature>.enabled (drift is
# surfaced by /api/runtime-config vs /actuator/info). See Qleex/docs/runbooks/launch-feature-flags.md.
ARG NEXT_PUBLIC_PAIR_CHAT_ENABLED=""
ARG NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED=""
ARG NEXT_PUBLIC_STUB_CLAIM_ENABLED=""
ARG NEXT_PUBLIC_INVENTORY_ENABLED=""
ARG NEXT_PUBLIC_FINANCE_ENABLED=""
ARG NEXT_PUBLIC_PAYROLL_ENABLED=""
ARG NEXT_PUBLIC_TAX_ENABLED=""
ARG NEXT_PUBLIC_CONTENT_ENABLED=""
ARG NEXT_PUBLIC_DEMAND_ENABLED=""
ARG NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED=""
ARG NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED=""
ARG NEXT_PUBLIC_CLIENT_IMPORT_ENABLED=""
ARG NEXT_PUBLIC_CALENDAR_SYNC_ENABLED=""
ARG NEXT_PUBLIC_WAITLIST_ENABLED=""
ARG NEXT_PUBLIC_RECURRING_BREAKS_ENABLED=""
# Mobile contextual header (slim per-page back+title, Phase 3). Ramped ON via
# deploy-frontend.yml (vars default 'true'); ad-hoc builds without the arg stay off.
ARG NEXT_PUBLIC_CONTEXTUAL_HEADER=""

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
    NEXT_PUBLIC_MAGIC_LINK_ENABLED=$NEXT_PUBLIC_MAGIC_LINK_ENABLED \
    NEXT_PUBLIC_PHONE_AUTH_ENABLED=$NEXT_PUBLIC_PHONE_AUTH_ENABLED \
    NEXT_PUBLIC_PHONE_MANAGEMENT_ENABLED=$NEXT_PUBLIC_PHONE_MANAGEMENT_ENABLED \
    NEXT_PUBLIC_IDENTITY_MANAGEMENT_ENABLED=$NEXT_PUBLIC_IDENTITY_MANAGEMENT_ENABLED \
    NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED=$NEXT_PUBLIC_OAUTH_IDENTITY_CONNECT_ENABLED \
    NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED=$NEXT_PUBLIC_TELEGRAM_AUTH_ENABLED \
    NEXT_PUBLIC_PAYMENTS_ENABLED=$NEXT_PUBLIC_PAYMENTS_ENABLED \
    NEXT_PUBLIC_FULL_CARD_ENABLED=$NEXT_PUBLIC_FULL_CARD_ENABLED \
    NEXT_PUBLIC_COMMIT_SHA=$NEXT_PUBLIC_COMMIT_SHA \
    NEXT_PUBLIC_CAPTCHA_PROVIDER=$NEXT_PUBLIC_CAPTCHA_PROVIDER \
    NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY=$NEXT_PUBLIC_YANDEX_CAPTCHA_CLIENT_KEY \
    NEXT_PUBLIC_YANDEX_VERIFICATION=$NEXT_PUBLIC_YANDEX_VERIFICATION \
    NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION=$NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION \
    NEXT_PUBLIC_PAIR_CHAT_ENABLED=$NEXT_PUBLIC_PAIR_CHAT_ENABLED \
    NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED=$NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED \
    NEXT_PUBLIC_STUB_CLAIM_ENABLED=$NEXT_PUBLIC_STUB_CLAIM_ENABLED \
    NEXT_PUBLIC_INVENTORY_ENABLED=$NEXT_PUBLIC_INVENTORY_ENABLED \
    NEXT_PUBLIC_FINANCE_ENABLED=$NEXT_PUBLIC_FINANCE_ENABLED \
    NEXT_PUBLIC_PAYROLL_ENABLED=$NEXT_PUBLIC_PAYROLL_ENABLED \
    NEXT_PUBLIC_TAX_ENABLED=$NEXT_PUBLIC_TAX_ENABLED \
    NEXT_PUBLIC_CONTENT_ENABLED=$NEXT_PUBLIC_CONTENT_ENABLED \
    NEXT_PUBLIC_DEMAND_ENABLED=$NEXT_PUBLIC_DEMAND_ENABLED \
    NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED=$NEXT_PUBLIC_PUBLIC_REVIEWS_ENABLED \
    NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED=$NEXT_PUBLIC_PACKAGE_ISSUE_ENABLED \
    NEXT_PUBLIC_CLIENT_IMPORT_ENABLED=$NEXT_PUBLIC_CLIENT_IMPORT_ENABLED \
    NEXT_PUBLIC_CALENDAR_SYNC_ENABLED=$NEXT_PUBLIC_CALENDAR_SYNC_ENABLED \
    NEXT_PUBLIC_WAITLIST_ENABLED=$NEXT_PUBLIC_WAITLIST_ENABLED \
    NEXT_PUBLIC_RECURRING_BREAKS_ENABLED=$NEXT_PUBLIC_RECURRING_BREAKS_ENABLED \
    NEXT_PUBLIC_CONTEXTUAL_HEADER=$NEXT_PUBLIC_CONTEXTUAL_HEADER

RUN npm run build

# ── Runtime stage ─────────────────────────────────────────────────────
# Pinned digest (verified 2026-04-28 от docker hub library/node).
# Renovate должен обновлять digest вместе с тегом — добавить renovate.json (W4).
FROM node:22-alpine@sha256:8ea2348b068a9544dae7317b4f3aafcdc032df1647bb7d768a05a5cad1a7683f
WORKDIR /app

ENV NODE_ENV=production

# Pull the patched Alpine openssl libs — base image ships libcrypto3/libssl3
# 3.5.6-r0 (Trivy HIGH CVE-2026-45447, PKCS7_verify heap UAF), fixed in 3.5.7-r0.
# Targeted upgrade (not full `apk upgrade`) keeps the layer minimal + deterministic.
# Must run as root, before `USER node`.
RUN apk upgrade --no-cache libcrypto3 libssl3 && rm -rf /var/cache/apk/*

# Remove the base image's bundled npm/npx — the Next.js standalone runtime is
# started via `node server.js` and never needs npm. Eliminates npm's vendored
# picomatch 4.0.3 (Trivy HIGH CVE-2026-33671) and trims attack surface. Must run
# as root, before `USER node`.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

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
