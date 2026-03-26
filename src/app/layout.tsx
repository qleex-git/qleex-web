import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { Inter, Manrope } from 'next/font/google'
import './globals.css'
import { Providers } from '@/components/layout/Providers'
import { TopBar } from '@/components/layout/TopBar'
import { BottomNav } from '@/components/layout/BottomNav'
import { DevChromeGate } from '@/components/layout/DevChromeGate'
import { InstallPromptBanner } from '@/components/shared/InstallPromptBanner'
import { UpdateBanner } from '@/components/shared/UpdateBanner'
import { OfflineBanner } from '@/components/shared/OfflineBanner'
import { getHostContext } from '@/lib/urls'

const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  adjustFontFallback: true,
})

const manrope = Manrope({
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
  weight: ['600', '700', '800'],
  variable: '--font-display-family',
  adjustFontFallback: true,
})

export const metadata: Metadata = {
  metadataBase: new URL('https://qleex.com'),
  title: 'Qleex — запись к мастеру',
  description: 'Быстрая запись к бьюти-мастерам',
  applicationName: 'Qleex',
  icons: {
    icon: '/favicon.ico',
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Qleex',
  },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#4E2563',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const h = await headers()
  const hostContext = getHostContext(h)
  const nonce = h.get('x-qleex-nonce') ?? undefined
  const showClientChrome = hostContext === 'client' || hostContext === 'dev'

  // PWA manifest: master/admin/support → dashboard manifest, client/dev → client manifest
  const manifestHref = hostContext === 'master' || hostContext === 'admin' || hostContext === 'support'
    ? '/manifest-master.webmanifest'
    : '/manifest.webmanifest'

  // SEO: prevent indexing on non-client hosts
  const noIndex = hostContext !== 'client' && hostContext !== 'dev'

  return (
    <html lang="ru" data-host-context={hostContext} suppressHydrationWarning>
      <head>
        <link rel="manifest" href={manifestHref} />
        {noIndex && <meta name="robots" content="noindex, nofollow" />}
      </head>
      <body className={`${inter.variable} ${manrope.variable} font-sans antialiased bg-background text-foreground`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-ring focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg focus:text-foreground focus:outline-none focus:ring-[3px] focus:ring-ring/50"
        >
          Перейти к содержимому
        </a>
        <Providers hostContext={hostContext} gaId={GA4_ID} nonce={nonce}>
          <div className="flex min-h-dvh flex-col">
            {showClientChrome && (
              <DevChromeGate>
                <TopBar />
              </DevChromeGate>
            )}
            <InstallPromptBanner />
            <UpdateBanner />
            <OfflineBanner />
            <main id="main-content" tabIndex={-1} className="flex-1 outline-none">{children}</main>
            {showClientChrome && (
              <DevChromeGate>
                <BottomNav />
              </DevChromeGate>
            )}
          </div>
        </Providers>
      </body>
    </html>
  )
}
