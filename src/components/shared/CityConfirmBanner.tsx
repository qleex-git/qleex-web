'use client'

import { useEffect, useMemo, useState } from 'react'
import { MapPin, X } from 'lucide-react'
import { CityPicker } from '@/components/shared/CitySheet'
import { FALLBACK_CITIES, useCityStore } from '@/stores/city'

const CLARIFIED_COOKIE = 'qleex_city_clarified'

/**
 * Read the `qleex_city_clarified` cookie purely client-side.
 *
 * SSR returns null deliberately — we don't render the banner on the server
 * because the cookie state isn't part of the routing decision and rendering
 * the banner SSR would cause a flash for users with `clarified=TRUE` (it
 * would briefly appear during hydration before client JS hides it).
 */
function readClarifiedCookie(): 'NOT_SET' | 'TRUE' | 'FALSE' | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie
    .split('; ')
    .find((c) => c.startsWith(`${CLARIFIED_COOKIE}=`))
  if (!match) return null
  const value = match.slice(CLARIFIED_COOKIE.length + 1)
  if (value === 'NOT_SET' || value === 'TRUE' || value === 'FALSE') return value
  return null
}

function persistClarified(value: 'TRUE' | 'FALSE') {
  if (typeof document === 'undefined') return
  const oneYear = 60 * 60 * 24 * 365
  const domain = process.env.NODE_ENV === 'production' ? '; Domain=.qleex.com' : ''
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  document.cookie = `${CLARIFIED_COOKIE}=${value}; Max-Age=${oneYear}; Path=/; SameSite=Lax${secure}${domain}`
}

/**
 * Soft confirmation banner — HH.ru / Avito / Yandex pattern.
 *
 * Visible ONLY when `qleex_city_clarified === 'NOT_SET'` AND we have an
 * inferred city in the store. Cleared once the user clicks Да or picks a
 * different city via the embedded CityPicker. Never blocks the page; CSS
 * border + soft tint, dismissable via the close button.
 *
 * Render only on the client subdomain — master / admin / dev hosts don't
 * have a city catalog and shouldn't surface this banner. Caller is
 * responsible for that gate (we just guard against `selectedCity` being
 * undefined which can happen briefly during SSR-to-client transition).
 */
export function CityConfirmBanner() {
  const { selectedCity, setCity } = useCityStore()
  const [pickerOpen, setPickerOpen] = useState(false)
  // Cookie-state is read client-side only — see readClarifiedCookie comment.
  // useState lazy initializer guarantees the read happens during the first
  // client render after hydration, not during SSR.
  const [clarified, setClarified] = useState<'NOT_SET' | 'TRUE' | 'FALSE' | null>(null)

  useEffect(() => {
    // Read cookie post-mount to avoid hydration mismatch: SSR returns null
    // (no document), client must produce same null on first paint, then we
    // flip on the second render once we know the cookie state. The
    // react-hooks/purity rule flags this as "setState in effect" but it's
    // the textbook hydration-safety pattern — same shape as PendingDeletionBanner.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setClarified(readClarifiedCookie())
  }, [])

  const visible = clarified === 'NOT_SET' && Boolean(selectedCity)
  const popularCities = useMemo(
    () => FALLBACK_CITIES.filter((c) => c.isPopular),
    [],
  )

  if (!visible) return null

  const confirm = () => {
    persistClarified('TRUE')
    setClarified('TRUE')
  }
  const dismiss = () => {
    // Treat the explicit close-button as a "false" — user actively rejected
    // the prompt. We won't re-show it within the cookie TTL.
    persistClarified('FALSE')
    setClarified('FALSE')
  }

  return (
    <div
      data-testid="city-confirm-banner"
      role="region"
      aria-label="Подтверждение города"
      className="border-b border-violet-200/60 bg-gradient-to-br from-violet-50 to-fuchsia-50 dark:from-violet-950/20 dark:to-fuchsia-950/20"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-5 py-3 sm:px-8">
        <MapPin size={18} className="shrink-0 text-violet-600 dark:text-violet-400" />
        <p className="flex-1 text-sm text-violet-900 dark:text-violet-200">
          Похоже, вы в&nbsp;<b>{selectedCity.name}</b> — это правильно?
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={confirm}
            className="rounded-full bg-foreground px-4 py-1.5 text-xs font-bold text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            Да, всё верно
          </button>
          <CityPicker
            open={pickerOpen}
            onOpenChange={setPickerOpen}
            selected={selectedCity}
            onSelect={(city) => {
              setCity(city)
              persistClarified('TRUE')
              setClarified('TRUE')
              setPickerOpen(false)
            }}
            cities={popularCities}
          >
            <button
              type="button"
              className="rounded-full border border-violet-300 dark:border-violet-700 bg-white/80 px-4 py-1.5 text-xs font-bold text-violet-900 dark:text-violet-200 dark:bg-violet-950/40 transition-colors hover:bg-white"
            >
              Сменить город
            </button>
          </CityPicker>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Закрыть"
            data-testid="city-banner-dismiss"
            className="flex size-7 items-center justify-center rounded-md text-violet-900/60 transition-colors hover:bg-violet-100 dark:hover:bg-violet-900/40"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
