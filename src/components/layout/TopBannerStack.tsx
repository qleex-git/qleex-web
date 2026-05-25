'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { InstallPromptBanner } from '@/components/shared/InstallPromptBanner'
import { UpdateBanner } from '@/components/shared/UpdateBanner'
import { OfflineBanner } from '@/components/shared/OfflineBanner'
import { CityConfirmBanner } from '@/components/shared/CityConfirmBanner'
import { EmailMissingBanner } from '@/components/email/EmailMissingBanner'

/**
 * Pinned stack of system banners that sits at the very top of the viewport
 * above every fixed top bar. Each child banner self-gates (returns null when
 * its trigger condition isn't met), so the wrapper height collapses to 0
 * and `--banner-stack-h` is removed from `<html>` — fixed top bars then
 * sit at `top: 0` as if the stack didn't exist.
 *
 * Why fixed-not-flow: TopBar's spacer pushes flow content below it, but
 * HomeTopBar (homepage) and MasterProfileView's floating nav are `fixed`
 * with no flow spacer — anything in-flow above the page content gets
 * covered by them. The banner stack lives at `top: var(--topbar-h)` so
 * it sits visually just below the top bar (z-[45] keeps modal overlays
 * at z-50 above it). main reads `--banner-stack-h` for its paddingTop so
 * page content shifts down by the banner height.
 *
 * Why ResizeObserver: banner visibility flips on auth/email/PWA/network
 * state — height transitions 0 → H → 0 throughout a session. Observing
 * the wrapper covers banner add/remove AND content reflow (e.g. flex-wrap
 * onto a second line on narrow viewports).
 *
 * Homepage exception: on `/` the banner is held invisible (opacity-0 +
 * pointer-events-none) until the user scrolls past
 * HOMEPAGE_REVEAL_SCROLL_PX. The threshold matches HomeTopBar's opacity-
 * progress ramp (`scrollY / 80`) so the bar finishes opaque exactly as the
 * banner finishes fading in — they read as one piece of chrome arriving
 * together. We also suppress `--banner-stack-h` on `/` so the hero is not
 * pushed down by a paddingTop strip waiting for a banner that may never
 * appear in this scroll session.
 */
interface TopBannerStackProps {
  showClientChrome: boolean
}

const HOMEPAGE_REVEAL_SCROLL_PX = 80

export function TopBannerStack({ showClientChrome }: TopBannerStackProps) {
  const ref = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const isHomepage = pathname === '/'
  const [revealedOnHomepage, setRevealedOnHomepage] = useState(false)

  // Subscribe to scroll only on `/`; on other pages the banner is always
  // visible and we don't need the listener. The `prev === next` guard inside
  // the setState callbacks prevents needless re-renders when scroll position
  // doesn't cross the reveal threshold. The lint exemptions are scoped to
  // each specific call — both setState invocations synchronize React with
  // an external system (window.scrollY / pathname change), which is the
  // documented escape hatch for `react-hooks/set-state-in-effect`.
  useEffect(() => {
    if (!isHomepage) {
      // Page change away from `/` — reset so a re-entry starts hidden again.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- external system sync on route change
      setRevealedOnHomepage((prev) => (prev ? false : prev))
      return
    }
    const sync = (next: boolean) => {
      setRevealedOnHomepage((prev) => (prev === next ? prev : next))
    }
    sync(window.scrollY >= HOMEPAGE_REVEAL_SCROLL_PX)
    const onScroll = () => sync(window.scrollY >= HOMEPAGE_REVEAL_SCROLL_PX)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [isHomepage])

  // Publish measured height as --banner-stack-h so fixed top bars sit below
  // us. Suppress entirely on `/` — hero is meant to be full-bleed under the
  // transparent HomeTopBar, and reserving a paddingTop strip would re-create
  // the visible seam we're trying to remove.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const root = document.documentElement
    const update = () => {
      if (isHomepage) {
        root.style.removeProperty('--banner-stack-h')
        return
      }
      const h = el.offsetHeight
      if (h > 0) root.style.setProperty('--banner-stack-h', `${h}px`)
      else root.style.removeProperty('--banner-stack-h')
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      ro.disconnect()
      root.style.removeProperty('--banner-stack-h')
    }
  }, [isHomepage])

  const hideOnHomepage = isHomepage && !revealedOnHomepage

  return (
    <div
      ref={ref}
      data-testid="top-banner-stack"
      data-revealed={!hideOnHomepage}
      className={
        'fixed inset-x-0 z-[45] transition-opacity duration-300 ' +
        (hideOnHomepage ? 'pointer-events-none opacity-0' : 'opacity-100')
      }
      style={{ top: 'var(--topbar-h, 3.5rem)' }}
    >
      <InstallPromptBanner />
      <UpdateBanner />
      <OfflineBanner />
      {showClientChrome && <CityConfirmBanner />}
      {showClientChrome && <EmailMissingBanner />}
    </div>
  )
}
