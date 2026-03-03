import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import withBundleAnalyzerInit from "@next/bundle-analyzer";

const withBundleAnalyzer = withBundleAnalyzerInit({
  enabled: process.env.ANALYZE === "true",
});

const isDev = process.env.NODE_ENV === "development";
const isProd = process.env.NEXT_PUBLIC_API_URL?.startsWith("https://");

// Include API origin in connect-src so browser can reach the backend
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";
const apiOrigin = apiUrl.replace(/\/api.*$/, ""); // strip path, keep origin

const csp = [
  "default-src 'self'",
  // unsafe-eval only in dev (Next.js HMR); removed in prod
  isDev
    ? "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://telegram.org"
    : "script-src 'self' 'unsafe-inline' https://telegram.org",
  "style-src 'self' 'unsafe-inline'", // Tailwind inline styles
  "img-src 'self' data: blob: https:",
  `connect-src 'self' ${apiOrigin} https://*.qleex.app https://*.qleex.com https://*.ngrok-free.app https://*.sentry.io`,
  "font-src 'self' data:",
  "frame-src 'none'", // YooKassa uses full-page redirect, not iframe
  // Allow Telegram to embed as Mini App (WebView/iframe)
  "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org",
  "form-action 'self'", // prevent form action hijacking
  "worker-src 'self'", // service worker
  "object-src 'none'", // disable Flash/plugins
  "base-uri 'self'", // prevent base tag injection
  // upgrade-insecure-requests only in prod (breaks HTTP localhost in CI/dev)
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:8080/api/:path*",
      },
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "127.0.0.1" },
      // TODO: добавить S3/CDN hostname при подключении storage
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
          // Relaxed COOP for Telegram Mini App WebView compatibility
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
    ];
  },
};

export default withSentryConfig(withBundleAnalyzer(nextConfig), {
  silent: true,
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
});
