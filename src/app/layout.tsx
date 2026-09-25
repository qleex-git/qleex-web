import type { Metadata, Viewport } from 'next'
import { cookies, headers } from 'next/headers'
import { Inter, Lora } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/layout/Providers'
import { TopBar } from '@/components/layout/TopBar'
import { ClientMobileHeader } from '@/components/layout/ClientMobileHeader'
import { isContextualHeaderEnabled } from '@/lib/contextual-header-enabled'
import { BottomNav } from '@/components/layout/BottomNav'
import { CityConfirmBanner } from '@/components/shared/CityConfirmBanner'
import { CityTravelNudge } from '@/components/permissions/CityTravelNudge'
import { ClientFooter } from '@/components/layout/ClientFooter'
import { LegalInfoProvider } from '@/components/legal/LegalInfoProvider'
import { fetchLegalIdentity } from '@/lib/server/legal-identity'
import { CityProvider } from '@/components/layout/CityProvider'
import { LocationAutoPrompt } from '@/components/permissions/LocationAutoPrompt'
import { DevChromeGate } from '@/components/layout/DevChromeGate'
import { isOAuthIdentityConnectEnabled } from '@/lib/features'
import { TopBannerStack } from '@/components/layout/TopBannerStack'
import { CITY_COOKIE, CLARIFIED_COOKIE, type ClarifiedState } from '@/lib/city-cookie'
import { getHostContext } from '@/lib/urls'
import { JsonLd } from '@/components/seo/JsonLd'
import { isIndexableHostContext } from '@/lib/seo/host-gate'
import { organizationSchema, websiteSchema } from '@/lib/seo/schema'
import { AppleSplashLinks } from '@/components/shared/AppleSplashLinks'
import { AppBadge } from '@/components/shared/AppBadge'

const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
  weight: ['400', '500', '600', '700'],
  adjustFontFallback: true,
})

const lora = Lora({
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-lora',
})

export const metadata: Metadata = {
  metadataBase: new URL('https://qleex.com'),
  title: 'Qleex — онлайн-запись к бьюти-мастерам',
  description:
    'Онлайн-запись к проверенным бьюти-мастерам и в салоны красоты: маникюр, ' +
    'причёски, окрашивание, брови, ресницы, косметология и массаж. Реальные ' +
    'отзывы, портфолио и свободное время — без звонков.',
  applicationName: 'Qleex',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    // 'default' (opaque bar) — deliberately NOT 'black-translucent'. The
    // translucent bar forces the iOS status-bar glyphs WHITE unconditionally,
    // which are invisible over the white light-mode background (theme_color is
    // ignored in that mode). With 'default', iOS draws an opaque bar coloured
    // from `theme_color` (see the viewport export below) and auto-contrasts the
    // glyphs per scheme: dark glyphs on the light #ffffff, white on dark #16131C.
    statusBarStyle: 'default',
    title: 'Qleex',
  },
  formatDetection: { telephone: false },
  openGraph: {
    type: 'website',
    siteName: 'Qleex',
    locale: 'ru_RU',
    url: 'https://qleex.com',
    title: 'Qleex — онлайн-запись к бьюти-мастерам',
    description:
      'Онлайн-запись к проверенным бьюти-мастерам и в салоны красоты: маникюр, ' +
      'причёски, окрашивание, брови, ресницы, косметология и массаж. Без звонков.',
    // og:image берётся из app/opengraph-image.tsx (file-based convention) —
    // генерится один раз и кешируется Next, отдельный бинарный asset не нужен.
  },
  // Search-engine ownership verification. Paste the codes from
  // webmaster.yandex.ru / search.google.com/search-console into the env vars;
  // Next.js renders <meta name="yandex-verification"> / <meta name="google-site-verification">.
  // DNS/file-based verification also works and needs no code here.
  verification: {
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
      : {}),
    ...(process.env.NEXT_PUBLIC_YANDEX_VERIFICATION
      ? { yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION }
      : {}),
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Single static default (light body surface #FAFAF8). ThemeColorSync updates
  // this at runtime to match the ACTUAL next-themes theme (the `.dark` class),
  // not the OS `prefers-color-scheme` — a force-toggled user otherwise gets
  // mismatched browser chrome (white status bar over a dark page).
  themeColor: '#FAFAF8',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Сведения об операторе тянем на СЕРВЕРЕ: раскрытие по 149-ФЗ ст.10 ч.2 не должно
  // зависеть от того, выполнился ли клиентский JS, и не должно мигать заглушкой
  // «реквизиты временно недоступны» на первых кадрах. При ошибке — null, и
  // useLegalInfo догрузит данные с клиента как раньше.
  const [legalIdentity, h] = await Promise.all([fetchLegalIdentity(), headers()])
  const hostContext = getHostContext(h)
  const nonce = h.get('x-qleex-nonce') ?? undefined
  const showClientChrome = hostContext === 'client' || hostContext === 'dev'
  // Phase 3 dark-launch: mobile contextual header (default-off). Desktop keeps TopBar.
  const contextualHeader = isContextualHeaderEnabled()

  // Resolve the initial city for the Zustand store BEFORE the first paint.
  // Priority: persisted cookie (returning visitor) → middleware-set header
  // (first visit, geo-detected) → null (CityProvider keeps DEFAULT_CITY).
  const cookieStore = await cookies()
  const initialCityId =
    cookieStore.get(CITY_COOKIE)?.value
    ?? h.get('x-detected-city-id')
    ?? null
  const rawClarified = cookieStore.get(CLARIFIED_COOKIE)?.value
  const initialClarified: ClarifiedState | null =
    rawClarified === 'NOT_SET' || rawClarified === 'TRUE' || rawClarified === 'FALSE'
      ? rawClarified
      : null

  // PWA manifest: master/admin/support → dashboard manifest, client/dev → client manifest
  const manifestHref = hostContext === 'master' || hostContext === 'admin' || hostContext === 'support'
    ? '/manifest-master.webmanifest'
    : '/manifest.webmanifest'

  // SEO: prevent indexing on non-client hosts
  const noIndex = hostContext !== 'client' && hostContext !== 'dev'

  // Site-wide JSON-LD (Organization + WebSite) — ТОЛЬКО на индексируемом
  // клиентском хосте, никогда рядом с noindex (staging/master/admin/support).
  const emitSiteSchema = isIndexableHostContext(hostContext, h.get('host'))

  return (
    <html lang="ru" data-host-context={hostContext} suppressHydrationWarning>
      <head>
        <link rel="manifest" href={manifestHref} />
        {/* Legacy iOS standalone signal. Next's `appleWebApp` metadata emits only
            the standard `mobile-web-app-capable`; iOS 16.4–17 still keys splash-
            screen + standalone launch off the apple-prefixed meta, so emit both. */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <AppleSplashLinks />
        {noIndex && <meta name="robots" content="noindex, nofollow" />}
        {emitSiteSchema && (
          <JsonLd id="schema-org-website" data={[organizationSchema(), websiteSchema()]} />
        )}
        {/* Stage 4 — Google Identity Services + AppleID JS SDKs loaded
            conditionally on the OAuth-connect sub-flag. Both are needed
            ONLY for the Google/Apple rows inside the Connected accounts
            section; with the 2026-05-27 product decision to expose only
            Telegram, the scripts are gated by `isOAuthIdentityConnectEnabled`
            so no third-party connections fire when those rows are hidden.
            Loaded in <head> with `async defer` so they don't block initial
            render. */}
        {isOAuthIdentityConnectEnabled() && (
          <>
            <script src="https://accounts.google.com/gsi/client" async defer />
            <script
              src="https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js"
              async
              defer
            />
          </>
        )}
      </head>
      <body className={`${inter.className} ${lora.variable} antialiased bg-surface-base text-foreground`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-ring focus:bg-surface-base focus:px-4 focus:py-2 focus:text-sm focus:shadow-lg"
        >
          Перейти к содержимому
        </a>
        <Providers hostContext={hostContext} gaId={GA4_ID} nonce={nonce}>
          <LegalInfoProvider value={legalIdentity}>
          <CityProvider initialCityId={initialCityId} initialClarified={initialClarified} />
          {showClientChrome && <LocationAutoPrompt initialClarified={initialClarified} />}
          <div className="flex min-h-dvh flex-col">
            {showClientChrome && (
              <DevChromeGate>
                {contextualHeader ? (
                  <>
                    {/* Mobile: slim contextual header. Desktop: full TopBar. */}
                    <ClientMobileHeader />
                    <div className="hidden md:block">
                      <TopBar />
                    </div>
                  </>
                ) : (
                  <TopBar />
                )}
              </DevChromeGate>
            )}
            <TopBannerStack showClientChrome={showClientChrome} />
            <main
              id="main-content"
              tabIndex={-1}
              className="flex-1 outline-none"
              style={{ paddingTop: 'var(--banner-stack-h, 0px)' }}
            >
              {children}
            </main>
            {showClientChrome && <ClientFooter />}
            {showClientChrome && (
              <DevChromeGate>
                <BottomNav />
              </DevChromeGate>
            )}
            {showClientChrome && <CityConfirmBanner />}
            {showClientChrome && <CityTravelNudge />}
            {/* Client-host only (NOT dev): on the localhost dev host both this and
                the master layout's MasterAppBadge can mount for /master routes and
                fight over the single app-icon badge. In prod the client and master
                PWAs are separate origins, so exactly one ever mounts. */}
            {hostContext === 'client' && <AppBadge />}
          </div>
          </LegalInfoProvider>
        </Providers>
      </body>
    </html>
  )
}
