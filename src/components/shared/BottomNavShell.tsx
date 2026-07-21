'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { MoreHorizontal, X } from 'lucide-react'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { cn } from '@/lib/utils'

import { NotificationBadge } from '@/components/shared/NotificationBadge'

export interface NavItem {
  href: string
  icon: React.ElementType
  label: string
  badge?: number
}

/** Optional labelled grouping for the "Ещё" sheet. When provided it replaces the flat `moreItems`. */
export interface MoreSection { label: string; items: NavItem[] }

interface BottomNavShellProps {
  items: NavItem[]
  moreItems?: NavItem[]
  moreSections?: MoreSection[]
  moreExtra?: React.ReactNode | ((close: () => void) => React.ReactNode)
  moreBadge?: number
  ariaLabel: string
  isActive: (pathname: string, href: string) => boolean
  resolveHref?: (href: string) => string
  onInterceptClick?: (href: string, e: React.MouseEvent) => void
}

// Detents for the «Ещё» drawer (M7). It opens at 60% — enough for the first
// groups without covering the whole screen — and expands to 92% on drag. The
// last detent is the only one where the body scrolls; below it a vertical drag
// belongs to the sheet, not to the list (documented vaul snap-point pattern).
const MORE_SNAP_POINTS = ['60%', '92%']
const MORE_INITIAL_SNAP = MORE_SNAP_POINTS[0]!
const MORE_FULL_SNAP = MORE_SNAP_POINTS[MORE_SNAP_POINTS.length - 1]!

export function BottomNavShell({
  items,
  moreItems,
  moreSections,
  moreExtra,
  moreBadge,
  ariaLabel,
  isActive,
  resolveHref,
  onInterceptClick,
}: BottomNavShellProps) {
  const pathname = usePathname()
  const [moreOpen, setMoreOpen] = useState(false)
  const [moreSnap, setMoreSnap] = useState<number | string | null>(MORE_INITIAL_SNAP)

  // Every open starts at the small detent; otherwise the drawer would reopen at
  // whatever height the user dragged it to last time.
  function handleMoreOpenChange(open: boolean) {
    if (open) setMoreSnap(MORE_INITIAL_SNAP)
    setMoreOpen(open)
  }

  // Below the top detent the list is `overflow-hidden` so a vertical drag
  // reaches the sheet instead of scrolling the rows (vaul's `shouldDrag` only
  // yields to a live scroller). That trade is fine for a thumb and ruinous for
  // everyone without one: a switch-control, tremor or external-keyboard user
  // cannot drag, so the rows below the fold stop existing. Rather than give up
  // the gesture, promote the sheet to its full — scrollable — detent the moment
  // the interaction is demonstrably NOT a pointer one: activation by
  // Enter/Space, or focus/keys landing inside the list.
  const expandForNonPointer = () => setMoreSnap(MORE_FULL_SNAP)

  function handleMoreTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== 'Enter' && e.key !== ' ') return
    // Own the activation outright: without preventDefault the browser would
    // also synthesise a click and reopen at the small detent.
    e.preventDefault()
    setMoreOpen(true)
    setMoreSnap(MORE_FULL_SNAP)
  }

  const atFullSnap = moreSnap === MORE_FULL_SNAP

  // Grouped sections take precedence; otherwise fall back to the flat list.
  const flatMore = moreSections ? moreSections.flatMap((s) => s.items) : (moreItems ?? [])
  const hasMore = flatMore.length > 0
  const moreActive = hasMore && flatMore.some((item) => isActive(pathname, item.href))

  return (
    <>
      <div className="h-[calc(var(--bottom-nav-h)+var(--sai-bottom))] pointer-events-none md:hidden" />
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t bg-surface-base/95 backdrop-blur supports-[backdrop-filter]:bg-surface-base/80 h-[calc(var(--bottom-nav-h)+var(--sai-bottom))] pb-[var(--sai-bottom)] pointer-events-auto md:hidden"
        aria-label={ariaLabel}
      >
        <div className="flex h-full items-center justify-around px-2">
          {items.map(({ href, icon: Icon, label, badge }) => {
            const active = isActive(pathname, href)
            const resolvedHref = resolveHref ? resolveHref(href) : href
            return (
              <Link
                key={href}
                href={resolvedHref}
                onClick={onInterceptClick ? (e) => onInterceptClick(href, e) : undefined}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-0',
                  // Non-colour active cue (WCAG 1.4.1): filled pill + heavier icon
                  // stroke, not hue alone. Inactive uses a readable text token
                  // (text-muted = --muted ≈ oklch 0.96 = near-white, unreadable).
                  active ? 'text-primary bg-surface-tinted' : 'text-text-secondary'
                )}
              >
                <div className="relative">
                  <Icon size={20} strokeWidth={active ? 2.5 : 1.8} />
                  {badge != null && badge > 0 && <NotificationBadge count={badge} />}
                </div>
                <span className="text-xs font-medium truncate">{label}</span>
              </Link>
            )
          })}

          {hasMore && (
            <button
              type="button"
              onClick={() => handleMoreOpenChange(true)}
              onKeyDown={handleMoreTriggerKeyDown}
              // WCAG 2.5.3 Label in Name: the accessible name must CONTAIN the
              // visible label. The old `aria-label="Дополнительные разделы"`
              // REPLACED it, so voice control had no way to hit «Ещё». The name
              // is now composed from the visible word plus sr-only detail, so
              // it always starts with what the eye reads.
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              // NOT aria-current: this button navigates nowhere, it opens a
              // sheet. The active-section state lives in the visual marker
              // below (`data-active` + filled pill) and in the sr-only suffix.
              data-active={moreActive}
              className={cn(
                'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-0',
                moreActive ? 'text-primary bg-surface-tinted' : 'text-text-secondary'
              )}
            >
              <div className="relative">
                <MoreHorizontal size={20} strokeWidth={moreActive ? 2.5 : 1.8} />
                {moreBadge != null && moreBadge > 0 && <NotificationBadge count={moreBadge} />}
              </div>
              <span className="text-xs font-medium">Ещё</span>
              {moreActive && <span className="sr-only">, текущий раздел</span>}
            </button>
          )}
        </div>
      </nav>

      {hasMore && (
        <Drawer
          open={moreOpen}
          onOpenChange={handleMoreOpenChange}
          snapPoints={MORE_SNAP_POINTS}
          activeSnapPoint={moreSnap}
          setActiveSnapPoint={setMoreSnap}
          // vaul defaults autoFocus to false and preventDefaults Radix's
          // onOpenAutoFocus, so without this the keyboard/switch-control user
          // stays parked on the trigger and the next Tab goes wherever DOM order
          // leads. The Radix Sheet this replaced moved focus into the panel —
          // opting back in keeps that behaviour.
          // jsx-a11y/no-autofocus targets the DOM `autofocus` attribute (steals
          // focus on page load). This is vaul's Root prop of the same name: it
          // renders no attribute and only restores dialog focus-on-open, which
          // is the accessible behaviour the rule exists to protect.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
        >
          {/* h-full + the snap points drive the height. The max-h override is
              written with the SAME data-variant as ui/drawer's base class
              (`…direction=bottom]:max-h-[80svh]`) so tailwind-merge — which
              resolves conflicts per variant, not by cascade — recognises the two
              as the same utility and drops the base one. An unprefixed max-h
              would be treated as a different key and both would survive. */}
          <DrawerContent className="h-full data-[vaul-drawer-direction=bottom]:max-h-[92svh]">
            <DrawerHeader className="flex flex-row items-center justify-between gap-2 pb-1 text-left">
              <DrawerTitle>Ещё</DrawerTitle>
              <DrawerClose
                aria-label="Закрыть"
                data-vaul-no-drag
                className="-mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
              >
                <X size={20} />
              </DrawerClose>
            </DrawerHeader>
            <div className="relative flex min-h-0 flex-1 flex-col">
            <div
              data-testid="more-nav-list"
              // Focus or a key press inside the list can only come from a
              // non-pointer modality (a tap on a row navigates and closes), so
              // either one is the signal to give up the drag affordance and
              // hand the user a real scroller.
              onFocus={atFullSnap ? undefined : expandForNonPointer}
              onKeyDown={atFullSnap ? undefined : expandForNonPointer}
              className={cn(
                'flex-1 space-y-1 px-4 pb-[calc(0.5rem+var(--sai-bottom))]',
                // Scroll only at the full detent — below it the vertical drag
                // must reach the drawer so the sheet expands instead of the
                // list scrolling under the user's thumb.
                atFullSnap ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden'
              )}
            >
              {(moreSections ?? [{ label: '', items: moreItems ?? [] }]).map((section) => (
                <div key={section.label || '_'} className="space-y-1">
                  {section.label && (
                    <p className="px-3 pt-2 pb-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground/70">
                      {section.label}
                    </p>
                  )}
                  {section.items.map(({ href, icon: Icon, label }) => {
                    const active = isActive(pathname, href)
                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMoreOpen(false)}
                        // vaul treats the whole content surface as a drag zone and
                        // only exempts `data-vaul-no-drag` subtrees or scrollables
                        // that are not at scroll-start. At the 60% detent this list
                        // is `overflow-hidden`, so without the marker a thumb tap
                        // with a few px of vertical wobble expands the sheet
                        // instead of navigating. Drag stays on the grabber, the
                        // header and the gaps around the rows.
                        data-vaul-no-drag
                        className={cn(
                          'flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors',
                          active
                            ? 'bg-surface-tinted text-primary'
                            : 'text-foreground hover:bg-surface-tinted'
                        )}
                      >
                        <Icon size={18} />
                        {label}
                      </Link>
                    )
                  })}
                </div>
              ))}
              {/* Consumer-supplied nodes (the anon «Войти» CTA, the master's
                  client-mode switch) get the same exemption — `shouldDrag` uses
                  `closest('[data-vaul-no-drag]')`, so the wrapper covers them. */}
              <div data-vaul-no-drag>
                {typeof moreExtra === 'function' ? moreExtra(() => setMoreOpen(false)) : moreExtra}
              </div>
            </div>
              {/* Clipping with no visual tell is its own defect: a sighted
                  pointer user has no way to know the list continues. A fade at
                  the cut edge says «there is more», and disappears once the
                  sheet is at its full height and genuinely scrollable. */}
              {!atFullSnap && (
                <div
                  data-testid="more-nav-clipped-hint"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-background to-transparent"
                />
              )}
            </div>
          </DrawerContent>
        </Drawer>
      )}
    </>
  )
}
