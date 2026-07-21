'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, type RefObject, type UIEvent } from 'react'

/**
 * M8 — shared plumbing for the three calendar grids that legitimately keep a
 * horizontal scroll (salon day, salon week, mobile week).
 *
 * A time grid cannot reflow: N master columns × a fixed px-per-hour ruler is a
 * matrix, not a list, and squeezing it to 360px would make every block unreadable.
 * So the scroll stays — but three defects around it do not:
 *
 * 1. Each grid had a SECOND scroll container on its day/master header strip.
 *    Two independent scrollers desync the moment either is touched, and the
 *    headers then label the wrong columns. One scroller (the body) drives now;
 *    the header follows via `onBodyScroll`.
 * 2. The scroll was invisible (`scrollbar-none`), so nothing said there was more
 *    grid to the right. `GridEdgeHint` is the same edge gradient the salon
 *    clients list already uses (SalonClientsPage) — a visible affordance.
 * 3. That affordance must not LIE. The salon grids are width-driven by the master
 *    count (`mastersCount × column width`), so a salon with one or two masters
 *    fits inside `max-w-6xl` on a desktop with nothing to its right. The hint is
 *    therefore rendered only while the body actually overflows — `canScrollX`.
 *
 * No CONTROLS live inside these scrollers; the toolbar that owns the buttons is
 * pinned outside them (see master/calendar/page.tsx).
 *
 * 4. The edge hint was an affordance for a sighted person with a finger ONLY: the
 *    gradient is `aria-hidden` and the scroller carried no `tabIndex`, so the grid
 *    could not be panned from the keyboard and nothing announced that it continues
 *    to the right. `scrollRegionProps` turns the overflowing body into a focusable,
 *    named, described region (the standard scrollable-region treatment). It is
 *    deliberately conditional on `canScrollX` — a grid that fits must not leave a
 *    phantom tab stop behind.
 */
export function useSyncedGridScroll(bodyRef: RefObject<HTMLDivElement | null>, label: string) {
  const headerRef = useRef<HTMLDivElement | null>(null)
  const [canScrollX, setCanScrollX] = useState(false)
  const hintId = useId()

  const measure = useCallback(() => {
    const body = bodyRef.current
    // 1px slack: sub-pixel column widths otherwise report a permanent hairline overflow.
    setCanScrollX(!!body && body.scrollWidth > body.clientWidth + 1)
  }, [bodyRef])

  const onBodyScroll = useCallback(
    (e: UIEvent<HTMLDivElement>) => {
      const header = headerRef.current
      if (header) header.scrollLeft = e.currentTarget.scrollLeft
      measure()
    },
    [measure],
  )

  useEffect(() => {
    // Deliberate measure-after-commit: overflow is only knowable once the grid has been
    // laid out, which is what an effect is for (same pattern as NowLine in this folder).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    measure()

    const body = bodyRef.current
    window.addEventListener('resize', measure)
    // A column-count change (master added, filter applied) resizes the grid without any
    // scroll or window resize, so observe the scroller and its width-bearing child too.
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (observer && body) {
      observer.observe(body)
      if (body.firstElementChild) observer.observe(body.firstElementChild)
    }
    return () => {
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  }, [bodyRef, measure])

  const scrollRegionProps = useMemo(
    () =>
      canScrollX
        ? ({
            tabIndex: 0,
            role: 'region',
            'aria-label': label,
            'aria-describedby': hintId,
          } as const)
        : ({ 'aria-describedby': undefined } as const),
    [canScrollX, label, hintId],
  )

  return { headerRef, onBodyScroll, canScrollX, scrollRegionProps }
}

/**
 * Right-edge fade telling the master the grid continues sideways.
 *
 * The gradient is decoration and stays out of the a11y tree; the *announcement*
 * rides an sr-only sibling that the scroll region references via
 * `aria-describedby` (see `scrollRegionProps`), so the affordance exists for a
 * screen-reader user too — not only for a sighted one with a finger.
 */
export function GridEdgeHint({ testId, descriptionId }: { testId: string; descriptionId?: string }) {
  return (
    <div data-testid={testId}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 top-0 w-8 bg-gradient-to-l from-surface-base to-transparent"
      />
      {descriptionId && (
        <span id={descriptionId} className="sr-only">
          Сетка шире экрана — прокрутите вбок стрелками влево и вправо.
        </span>
      )}
    </div>
  )
}
