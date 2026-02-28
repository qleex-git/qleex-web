import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const isDev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  // unsafe-eval only in dev (Next.js HMR); removed in prod
  isDev
    ? "script-src 'self' 'unsafe-eval' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'", // Tailwind inline styles
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.qlee.app https://*.sentry.io",
  "font-src 'self' data:",
  "frame-src 'none'", // YooKassa uses full-page redirect, not iframe
  "frame-ancestors 'none'", // clickjacking prevention
  "form-action 'self'", // prevent form action hijacking
  "object-src 'none'", // disable Flash/plugins
  "base-uri 'self'", // prevent base tag injection
  "upgrade-insecure-requests", // force https in prod
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          // HSTS only in prod — avoids breaking local http dev
          ...(!isDev
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]
            : []),
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  silent: true,
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
});
