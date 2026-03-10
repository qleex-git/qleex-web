import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { Inter } from 'next/font/google'
import Script from 'next/script'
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
  themeColor: '#ffffff',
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
      {GA4_ID && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`} strategy="afterInteractive" nonce={nonce} />
          <Script id="ga4-init" strategy="afterInteractive" nonce={nonce}>{`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA4_ID}');
          `}</Script>
        </>
      )}
      <body className={`${inter.className} antialiased bg-background text-foreground`}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-ring focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:shadow-lg"
        >
          Перейти к содержимому
        </a>
        <Providers hostContext={hostContext}>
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
