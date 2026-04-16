interface MarketingSink {
  id: string
  load: (config: { gaId: string; nonce?: string }) => void
  unload: () => void
  trackConversion: (event: string, props: Record<string, unknown>) => void
  isLoaded: () => boolean
}

let ga4Loaded = false

const ga4Sink: MarketingSink = {
  id: 'ga4',

  isLoaded: () => ga4Loaded,

  load: ({ gaId, nonce }) => {
    if (ga4Loaded || typeof document === 'undefined') return
    if (!/^G-[A-Z0-9]{4,}$/.test(gaId)) {
      console.error('[marketing-sinks] Invalid GA4 ID format, refusing to inject script')
      return
    }

    const gtag = document.createElement('script')
    gtag.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`
    gtag.async = true
    gtag.dataset.consentSink = 'ga4'
    if (nonce) gtag.nonce = nonce
    document.head.appendChild(gtag)

    const init = document.createElement('script')
    init.dataset.consentSink = 'ga4-init'
    if (nonce) init.nonce = nonce
    init.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`
    document.head.appendChild(init)

    ga4Loaded = true
  },

  unload: () => {
    if (!ga4Loaded || typeof document === 'undefined') return

    document.querySelectorAll('script[data-consent-sink^="ga4"]').forEach((el) => el.remove())
    if (typeof window !== 'undefined') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(window as any).dataLayer = undefined
    }

    ga4Loaded = false
  },

  trackConversion: (event, props) => {
    if (!ga4Loaded) return
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', event, props)
    }
  },
}

export const MARKETING_SINKS: MarketingSink[] = [ga4Sink]
