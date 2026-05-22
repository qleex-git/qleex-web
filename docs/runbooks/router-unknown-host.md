# Router unknown-host triage

Owner: routing — see [CODEOWNERS](../../.github/CODEOWNERS).

The unknown-host gate at `src/lib/routes.ts:decideDebug` rejects requests
whose `Host:` header is not in the allowlist (HOST_POLICIES + STAGING_HOSTS
+ DEV_HOST_ALLOWLIST + PROD_HOST_ALLOWLIST). Mode is server-only env-var
`UNKNOWN_HOST_MODE`: `log-only` (default) | `enforce` | `off`.

## Symptoms

- Spike in `router.unknown_host` Loki events
- Spike in `router_unknown_host_total` Prometheus counter (TBD when OTel/Sentry plumbing lands)
- Legitimate user reports a 404 on a host that should serve content

## Rollback (env-flip — no code change required)

```bash
# Yandex Lockbox payload update via tofu (preferred — auditable)
tofu apply -var 'unknown_host_mode=log-only' infra/

# Or directly via yc CLI for emergency
yc lockbox payload update qleex-app-secrets \
    --payload "[{\"key\":\"UNKNOWN_HOST_MODE\",\"text_value\":\"log-only\"}]"

# Force-recreate the web container so it picks up new env
ssh prod-vm "cd /opt/qleex && docker compose --env-file .env.lockbox \
  up -d --force-recreate web"
```

Set to `off` to disable entirely (the rule short-circuits and falls through
to existing dev-passthrough behaviour).

## Triage steps

1. **Read structured log events** in Loki (Grafana → Explore):
   ```
   {app="qleex-web"} | json | event="router.unknown_host"
   ```
   Look at the `hostClass` distribution to identify what's hitting:
   - `unknown_subdomain` — most likely attacker probing (random or
     reconnaissance scans). Acceptable noise in `enforce` mode.
   - `empty` / `non_ascii` / `trailing_dot` — likely misconfigured
     monitoring or a buggy upstream proxy. Investigate the source IP.
   - `idn` — Cyrillic / non-ASCII IDN domain. Revisit IDN policy: we
     only accept A-label (punycode `xn--*`) entries in HOST_POLICIES.
   - `ipv4` / `ipv6` — bare-IP probes. Usually monitoring; verify it
     should be hitting the Spring Boot `/healthz` port directly, not
     Next.js.

2. **Need the raw host?** Toggle the operator window:
   ```bash
   tofu apply -var 'log_unknown_host_raw=true' infra/
   # ... triage for 5 minutes ...
   tofu apply -var 'log_unknown_host_raw=false' infra/
   ```
   The raw flag has no auto-expiry inside the code — operator MUST flip it
   back. Records of the toggle event live in the deployment platform's
   env-var change log (Yandex audit trail).

3. **Legitimate host rejected?** Two options:
   - **Permanent**: open a PR to add the host to `HOST_POLICIES.hostnames`
     in `src/lib/routes.ts`. Required if it's a new sub-app subdomain.
   - **Short-term**: set `PROD_HOST_ALLOWLIST=foo.qleex.com,bar.qleex.com`
     via env-flip + redeploy. Buys time without a code change.

4. **Misconfiguration alert fires** (passthrough path in unknown-host log)?
   That's a code bug — the `isPassthroughPath` function should have caught
   the path before the gate. Open an incident and inspect
   `routes.ts:isPassthroughPath` for the path pattern.

## Concrete LogQL alert queries (Loki / Promtail / Grafana)

Per [`MEMORY infra-ci-gotchas`](../../../.claude/projects/-Users-kirill-Documents-projects-Qleex/memory/infra-ci-gotchas.md), the Loki stack lives at I20.

```promql
# 1. SITE OUTAGE: >0.5% of requests rejected in enforce mode over 5 min.
#    Calibrate threshold AFTER log-only baseline week — bump if natural
#    attacker probe rate is higher than expected.
rate({app="qleex-web"} | json | event="router.unknown_host" | mode="enforce" [5m])
  / rate({app="qleex-web"} [5m]) > 0.005

# 2. MISCONFIG: any passthrough path appearing in unknown-host log is a
#    bug — passthrough should always win. Page immediately on any hit.
sum(count_over_time(
  {app="qleex-web"} | json
    | event="router.unknown_host"
    | path=~"api|healthz|.well-known|robots.txt|sitemap.xml|favicon.ico|sw.js"
  [5m]
)) > 0

# 3. LOGGING BROKEN: zero `router.boot` events in 30 min means the
#    module hasn't loaded anywhere → middleware broken or container
#    not starting. Page immediately.
absent_over_time({app="qleex-web"} | json | event="router.boot" [30m])

# 4. LOG SUPPRESSION SPIKE: token bucket dropping events under burst.
#    Signal that the rate-limit is doing its job under attack — alert
#    informational, not page.
rate({app="qleex-web"} | json | event="router.unknown_host_suppressed" [5m]) > 0
```

Wire these into Grafana alert rules at first stage A→B transition.
Threshold calibration: collect 7 days of log-only baseline first, then set
alert at 2-3× p95.

## Rollout stages

Staged dark-launch with explicit gate per stage (V4 plan §Phase 5):

| Stage | Duration | Target | Expected |
|---|---|---|---|
| **A — Log-only soak** | ≥7 days | All hosts | `UNKNOWN_HOST_MODE=log-only` everywhere. Baseline unknown-host rate. Whitelist any legitimate-but-missing host. |
| **B — Canary master** | 24-48h | `master.qleex.com` only | enforce — chosen because (a) lower traffic than client, (b) `support.qleex.com` is F27 DNS-blocked so can't be stage-B target |
| **C — admin** | 48h | `admin.qleex.com` | enforce |
| **D — full enforce** | indefinite | `qleex.com` (client) | enforce site-wide |
| **Permanent kill-switch** | indefinite | — | DO NOT remove `UNKNOWN_HOST_MODE` flag post stage D. Keep as permanent operational override. |

Rollback at any stage: env-flip `UNKNOWN_HOST_MODE=log-only` + redeploy.

## Empty-Host runtime matrix (Phase 0 deliverable)

These cells MUST be filled-in before enforce flip. Evidence captured via
`tcpdump -nn -A 'tcp port 3000'` on prod VM `51.250.92.56` and `curl -v`.

| Runtime | Host=empty behavior | Evidence |
|---|---|---|
| `next dev` (local) | TBD | `curl -H 'Host:' http://localhost:3000/` (capture pending) |
| `next start` self-hosted | TBD | (capture pending) |
| Behind Yandex Cloud LB | TBD | LB target group inspection + tcpdump on VM (pending) |
| HTTP/2 `:authority` mapping | TBD | `curl --http2 -H 'Host:' …` (pending) |

**Block stage A → B transition until all 4 cells are filled.**

## IDN policy (A-label only)

We accept only ASCII A-label punycode hostnames (`xn--*` form). Raw Cyrillic
IDN hostnames are rejected by `stripPort` (non-ASCII → `''`) AND by absence
from `HOST_POLICIES` after URL-parser normalisation. Future Cyrillic IDN
ships → add the punycode form directly to `HOST_POLICIES.hostnames`.

Email templates MUST NOT construct Cyrillic IDN URLs — they stay on the
ASCII canonical form (`qleex.com`, `master.qleex.com`, etc.).

## Owners

- Routing code (`src/lib/routes.ts`, `src/middleware.ts`, `src/lib/urls.ts`) — see CODEOWNERS
- Runbook + Loki alerts — same team
- Lockbox env-var changes — ops on-call
