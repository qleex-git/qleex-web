'use client'

import { Children, useState, type ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useMediaQuery } from '@/hooks/useMediaQuery'

interface CalendarToolbarOverflowProps {
  children: ReactNode
}

/**
 * M8 / Фаза 4 — the calendar toolbar held seven controls in one `flex-wrap` row
 * inside a fixed-height flex column. At 360 px it wrapped onto two or three rows
 * and ate the calendar grid it was pinned above — the pinning was supposed to
 * protect that grid, so the toolbar was defeating its own purpose.
 *
 * The split is by ROLE, not by size. Primary — вид, дата, «Новая запись» — is how
 * the master moves through the calendar and books, and stays on the bar at every
 * width. Secondary — плотность, уведомления при переносе, очередь, легенда — is
 * settings and reference, consulted rarely, and collapses in here.
 *
 * Rendered as one branch or the other rather than a `hidden` / `sm:flex` class
 * pair: the pair would put a duplicate copy of every control in the DOM, so a
 * screen reader would read the legend twice and two elements would answer to the
 * same label. The media query matches the `sm` breakpoint the rest of the bar
 * uses. During SSR/first paint `useMediaQuery` reports false, i.e. the compact
 * form — the safe way round, since it never overflows a narrow screen.
 */
export function CalendarToolbarOverflow({ children }: CalendarToolbarOverflowProps) {
  const [open, setOpen] = useState(false)
  const isWide = useMediaQuery('(min-width: 640px)')

  // `Children.toArray` drops null/undefined/boolean, so a bar whose secondary
  // controls are all conditioned out renders no phantom «Ещё» button.
  const items = Children.toArray(children)
  if (items.length === 0) return null

  if (isWide) return <>{children}</>

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="calendar-toolbar-more"
          aria-label="Ещё"
          className="inline-flex min-h-[var(--tap)] min-w-[var(--tap)] items-center justify-center rounded-full border border-border-rest text-text-secondary transition-colors hover:bg-surface-tinted"
        >
          <MoreHorizontal size={16} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        data-testid="calendar-toolbar-more-panel"
        // Stacked, not wrapped: the whole point is that these stop competing for
        // horizontal room. `w-auto` lets the panel size to the widest control.
        className="flex w-auto min-w-[13rem] flex-col items-start gap-3 p-3"
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}
