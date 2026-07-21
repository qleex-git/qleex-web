'use client'

import { type ComponentProps, type ReactNode } from 'react'
import { VisuallyHidden } from 'radix-ui'
import {
  Drawer,
  DrawerNestedRoot,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '@/components/ui/drawer'
import { cn } from '@/lib/utils'

type DrawerContentProps = ComponentProps<typeof DrawerContent>

interface BottomSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Required — a dialog without an accessible name is unusable by screen reader. */
  title: string
  /** Keep the name for assistive tech but drop it visually (the auth sheet draws its own chrome). */
  titleHidden?: boolean
  description?: string
  /** Slot inside the header row, before the title (back arrow, avatar). */
  headerLeft?: ReactNode
  /** Slot inside the header row, after the title (close button). */
  headerRight?: ReactNode
  /**
   * Region pinned between the header and the scroller — a search field, a
   * filter row. Always exempt from dragging: text selection inside a drag
   * surface is impossible.
   */
  stickyTop?: ReactNode
  /**
   * Height utility for the panel. MUST be written with vaul's direction
   * variant when it overrides a height, e.g.
   * `data-[vaul-drawer-direction=bottom]:h-[85svh]`, or plain `h-*` which does
   * not collide with the base `…:max-h-[80svh]` at all — see the note below.
   */
  heightClass?: string
  className?: string
  bodyClassName?: string
  /**
   * Confine dragging to the grabber and header. Use for sheets whose body is a
   * FORM rather than a list: there, a drag that starts on the content is far
   * more likely to be a mis-swipe over an input than an intent to dismiss, and
   * the cost of getting it wrong is a discarded flow rather than a re-scroll.
   */
  dragFromHandleOnly?: boolean
  /** Set when this sheet opens from within another sheet. */
  nested?: boolean
  onEscapeKeyDown?: DrawerContentProps['onEscapeKeyDown']
  onInteractOutside?: DrawerContentProps['onInteractOutside']
  children: ReactNode
}

/**
 * The project's bottom sheet: one vaul drawer, one set of gesture/scroll/focus
 * decisions.
 *
 * It exists because those decisions are individually subtle and collectively
 * invisible — a call site that forgets `autoFocus` looks identical to one that
 * does not, right up until a keyboard user opens it and stays parked on the
 * trigger. Everything below is a defect that was, or would have been, shipped
 * once per call site.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  titleHidden,
  description,
  headerLeft,
  headerRight,
  stickyTop,
  heightClass,
  className,
  bodyClassName,
  dragFromHandleOnly,
  nested,
  onEscapeKeyDown,
  onInteractOutside,
  children,
}: BottomSheetProps) {
  const Root = nested ? DrawerNestedRoot : Drawer

  const heading = (
    <div className="min-w-0 flex-1">
      <DrawerTitle className={cn(titleHidden && 'sr-only')}>{title}</DrawerTitle>
      {description && <DrawerDescription>{description}</DrawerDescription>}
    </div>
  )

  return (
    <Root
      open={open}
      // The single close funnel. vaul drives drag-dismiss, overlay click, Escape
      // and DrawerClose all through this one callback, which is what lets a
      // consumer's teardown logic key on `open` alone and stay correct however
      // the sheet was closed. Do not add a second path (`onClose`, a local
      // state mirror) — see AuthSheet.gesture.test.tsx for why.
      onOpenChange={onOpenChange}
      // vaul defaults this to false AND preventDefaults Radix's
      // onOpenAutoFocus, so without it focus never enters the panel: the
      // keyboard/switch user stays on the trigger and the next Tab walks the
      // page behind the sheet. Radix's Sheet — which every one of these call
      // sites used to be — moved focus in. Opting back in restores that.
      // eslint-disable-next-line jsx-a11y/no-autofocus
      autoFocus
    >
      <DrawerContent
        // Height override note: `ui/drawer` pins
        // `data-[vaul-drawer-direction=bottom]:max-h-[80svh]`. tailwind-merge
        // only displaces a class when BOTH the variant prefix and the property
        // group match, so an unprefixed `max-h-*` here would NOT remove it and
        // both would reach the browser. Callers wanting a different cap must
        // repeat the prefix; callers wanting a fixed height pass a plain `h-*`
        // (a different property, no conflict) — and then also clear the cap.
        // …and `max-h-[100svh]` rather than the obvious `max-h-none`: in
        // tailwind-merge 3.5.0 `none` is not part of the max-h scale, so
        // `…:max-h-none` is an UNKNOWN class — it merges nothing, the base
        // `…:max-h-[80svh]` survives beside it, and the fixed height is
        // silently clipped to 80svh. An arbitrary value is recognised and
        // does displace the base. Verified, not assumed — see the test.
        className={cn(
          heightClass && 'data-[vaul-drawer-direction=bottom]:max-h-[100svh]',
          heightClass,
          className,
        )}
        onEscapeKeyDown={onEscapeKeyDown}
        onInteractOutside={onInteractOutside}
      >
        {titleHidden && !headerLeft && !headerRight ? (
          <VisuallyHidden.Root>
            <DrawerTitle>{title}</DrawerTitle>
          </VisuallyHidden.Root>
        ) : (
          <DrawerHeader className="flex flex-row items-center gap-2 pb-2 text-left">
            {headerLeft}
            {heading}
            {headerRight}
          </DrawerHeader>
        )}

        {stickyTop && (
          <div data-testid="bottom-sheet-sticky" data-vaul-no-drag className="shrink-0">
            {stickyTop}
          </div>
        )}

        <div
          data-testid="bottom-sheet-body"
          // A form body opts out of dragging entirely; a list body stays
          // draggable, because vaul yields to a live scroller and only claims
          // the gesture at scroll-top — which is the standard sheet idiom and
          // the reason a long list still scrolls under the thumb.
          {...(dragFromHandleOnly ? { 'data-vaul-no-drag': '' } : {})}
          className={cn(
            'min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+var(--sai-bottom))]',
            bodyClassName,
          )}
        >
          {children}
        </div>
      </DrawerContent>
    </Root>
  )
}
