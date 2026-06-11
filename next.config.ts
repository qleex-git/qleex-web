import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import withBundleAnalyzerInit from "@next/bundle-analyzer";
import pkg from "./package.json";

const withBundleAnalyzer = withBundleAnalyzerInit({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  output: "standalone",
  productionBrowserSourceMaps: false,
  // Expose app version to client bundle so /profile/about can render it
  // without bundling all of package.json. NO raw commit SHA is exposed —
  // healthz also drops it, see audit memory `healthz drops commit SHA`.
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
  // Anti-fingerprinting: drop the `X-Powered-By: Next.js` response header so a
  // CVE feed against a specific Next.js version doesn't hand attackers a list
  // of confirmed targets. Audit-2026-05-09 Phase 8.
  poweredByHeader: false,
  // No `/api/:path*` → backend rewrite (audit S-FE-MED-4).
  //
  // Browser API calls go through `lib/axios.ts`, which uses an absolute
  // `${NEXT_PUBLIC_API_URL}/api/v1` baseURL, so the rewrite was never
  // reached from production traffic. Leaving a catch-all `/api/:path*`
  // proxy meant any future `/api/foo` path we forgot to cover with a
  // Next.js route handler would silently bypass the BFF layer's auth,
  // CSRF (`sameOrigin`), and Redis-backed rate limits — exactly the
  // trust-boundary footgun the audit flagged.
  //
  // Same-origin `/api/auth/{session,refresh,logout}`, `/api/dadata`,
  // and `/api/csp-report` each have an explicit Next.js route handler
  // under `src/app/api/`, which owns their security posture.
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "127.0.0.1" },
      // Yandex Object Storage: path-scoped to the media bucket so the Next.js
      // Image Optimizer cannot proxy arbitrary buckets on the same host. Bucket
      // names follow the terraform `qleex-${env}-${purpose}` convention →
      // qleex-prod-media / qleex-staging-media (the earlier qleex-media /
      // qleex-media-staging patterns never matched a real bucket, so every
      // portfolio photo + avatar 400'd through next/image).
      { protocol: "https", hostname: "storage.yandexcloud.net", pathname: "/qleex-prod-media/**" },
      { protocol: "https", hostname: "storage.yandexcloud.net", pathname: "/qleex-staging-media/**" },
      // Own CDN: wildcard acceptable since we control the origin.
      { protocol: "https", hostname: "cdn.qleex.com", pathname: "/**" },
    ],
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default withSentryConfig(withBundleAnalyzer(nextConfig), {
  // Suppress Sentry CLI chatter on local dev where it's noise; keep it visible
  // in CI where a missing source-map upload or auth-token outage MUST be loud.
  // Audit-2026-05-09 Phase 8: previously `silent: true` swallowed CI signal too.
  silent: !process.env.CI,
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
});
