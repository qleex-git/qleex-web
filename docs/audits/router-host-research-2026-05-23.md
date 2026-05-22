# Routing host-validation: top-company patterns research (2026-05-23)

Phase −1.1 deliverable per [routing hardening plan V4](../../../../.claude/plans/prancy-snuggling-rabin.md).

## Patterns we apply

### 1. Edge termination of unknown hosts (Vercel / Cloudflare / Stripe / Shopify)

**Vercel**: requests to undeclared subdomains receive `404` with
`x-vercel-error: DEPLOYMENT_NOT_FOUND` header at the platform edge —
they never reach user middleware. Configured via Project Settings →
Domains. Wildcards require explicit NS delegation.

**Cloudflare**: Two layers of host validation:
- Zone-level Error 1014 / 530 (cross-user host enforcement)
- Worker-level `request.headers.get('host')` allowlist with 404 fallback

**Stripe**: deliberately does NOT operate `*.stripe.com` wildcard subdomains —
the attack class is removed by infrastructure choice.

**Shopify**: branded 404 from edge on unknown `<store>.myshopify.com`.

**GitHub Pages**: branded 404 ("There isn't a GitHub Pages site here") on
unknown `*.github.io`.

**Verdict: APPLY** — our middleware-based unknown-host gate mirrors this
pattern. Edge-termination is the canonical defense for the Host header
injection class (OWASP WSTG-CONF-07).

### 2. Dark-launch (OBSERVE → ENFORCE) pattern

**Envoy `header_validators`**: ships an `OBSERVE` mode that emits
violation events without blocking, then operators flip to `REJECT` after
soak. Mirrored exactly by our `UNKNOWN_HOST_MODE=log-only | enforce`.

**LaunchDarkly / Eppo**: dual-side flag pattern — UI + backend share the
same rollout rules. Critical for security gates where partial enforcement
creates split-brain risk.

**Industry consensus**: log-only soak ≥7 days → 1-5% canary → full enforce
→ keep kill-switch ≥30 days post-rollout.

**Verdict: APPLY** — our Phase 5 staged rollout (A→B→C→D + permanent
kill-switch) matches this exactly. Stage B = master.qleex.com instead of
support.qleex.com because F27 DNS is blocked.

### 3. CSP / security headers on every response path

**HackerOne #250729**: missing CSP on error page enabled cross-site
info-leak via timing oracle. Documented vulnerability requiring
security headers on 4xx + 5xx responses.

**Eleventy issue #55**: opposite failure mode — CSP only on 404 broke
legitimate JavaScript. Confirms invariant: same security header set must
apply on every response path, including reject.

**Verdict: APPLY** — our `setSecurityHeaders(res, 'unknown', '', host)`
on the reject path runs the same header builder used elsewhere, with a
dedicated `case 'unknown'` arm setting strictest CSP
(`default-src 'none'; frame-ancestors 'none'; base-uri 'none'`),
prod-only HSTS, X-Frame-Options DENY, no-referrer.

### 4. X-Forwarded-Host trust boundary

**AWS ALB / Cloudflare / Vercel** all document: `X-Forwarded-Host` is
safe to trust ONLY when the request reaches the application from a
known proxy IP within a controlled CIDR. Multi-hop chains amplify trust
fallacies — pick only the right-most hop the trusted proxy added.

**Symfony / Laravel / Spring Boot / Express** all expose a "trusted
proxies" configuration knob with the same semantics.

**Verdict: APPLY** — `getRequestHost(req)` gates XFH behind opt-in
env-var `TRUST_FORWARDED_HOST=true`. Default OFF. Phase 0 audit MUST
confirm Yandex Cloud LB topology before enabling. Single-hop only.

### 5. Punycode A-label canonical form (post-2023 CVE consensus)

Recommendations from RFC 5891 + post-2023 CVE write-ups:
- DNS + TLS resolve on A-label (`xn--*`) form
- Application allowlist comparison MUST be on A-label
- Decoding to U-label is for display only, never security decisions

**Verdict: APPLY** — `stripPort` rejects non-ASCII (`''`) which causes
unknown-host gate to deny. URL parser auto-encodes raw unicode to A-label,
so realistic IDN input arrives as punycode and is denied by the allowlist
(absent from HOST_POLICIES). Documented in [router-unknown-host runbook](../runbooks/router-unknown-host.md).

### 6. OpenTelemetry / Prometheus host-class metric labels

OpenTelemetry semconv `http.host` is intentionally not a label dimension —
unbounded cardinality. Standard pattern: bucket host into a small set of
classes (`known | unknown_subdomain | empty | idn | ipv4 | ipv6 | non_ascii`).
Our `classifyUnknownHost` follows this exactly: 7 bounded labels.

**Verdict: APPLY** — counter shape:
`router_unknown_host_total{mode, host_class, rule}`. Never raw host.

## Patterns we explicitly DON'T apply

### Patent: USPTO "method for routing subdomain requests"

Descriptive document, not normative engineering. Discarded.

### Generic "validate input" advice without code citation

Most security blog posts converge on "validate host". Not actionable
without concrete code patterns. Discarded.

### Blanket "use a WAF" hand-waving

WAF doesn't replace application-layer host validation — it's complementary.
Our gate runs in the edge runtime which IS the application-layer entry
point. WAF deferred to a separate ops conversation.

### Wildcard subdomain enumeration via DNS

Stripe-style "no wildcard at all" is the strongest pattern — we adopt it
implicitly by listing only explicit subdomains in HOST_POLICIES.

## References

- Vercel platform: routing & host docs (verified against `x-vercel-error: DEPLOYMENT_NOT_FOUND` behavior)
- Cloudflare: Host header validation Workers patterns
- Next.js middleware: matcher excluding `_next/static`, `_next/image`, favicon
- OWASP WSTG-CONF-07 (Host Header Injection) + OWASP Top-10:2025 A05
- Django: `ALLOWED_HOSTS` canonical allowlist pattern + 2018 settings post-mortems
- Envoy proxy: `header_validators` OBSERVE mode (`config/route/header_validators.proto`)
- AWS ALB / Cloudflare / Vercel: X-Forwarded-Host trust documentation
- LaunchDarkly / Eppo: dual-side flag pattern for security gates
- Eleventy issue #55: CSP-on-404 incident
- HackerOne report #250729: CSP-missing-on-error incident
- RFC 5891 (IDN) + post-2023 punycode CVE consensus papers
- OpenTelemetry semconv `http.host` (cardinality guidance)
