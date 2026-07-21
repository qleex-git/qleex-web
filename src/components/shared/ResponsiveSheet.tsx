'use client'

import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { BottomSheet } from '@/components/shared/BottomSheet'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { restoreFocus } from '@/lib/focus'
import { track } from '@/lib/analytics'

type CloseReason = 'gesture' | 'overlay' | 'close_button' | 'escape' | 'programmatic'

interface ResponsiveSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  context: string
  triggerRef?: RefObject<HTMLElement | null>
  headerLeft?: ReactNode
  children: ReactNode
}

export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  description,
  context,
  triggerRef,
  headerLeft,
  children,
}: ResponsiveSheetProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const lastIntentRef = useRef<CloseReason | null>(null)
  const lastFocusedRef = useRef<HTMLElement | null>(null)
  const openTimeRef = useRef(0)

  useEffect(() => {
    if (open) {
      lastFocusedRef.current = document.activeElement as HTMLElement | null
      openTimeRef.current = performance.now()
      track('sheet_opened', { context, mode: isDesktop ? 'sheet' : 'drawer' })
    }
  }, [open, context, isDesktop])

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      const reason = lastIntentRef.current ?? (isDesktop ? 'overlay' : 'gesture')
      const durationMs = openTimeRef.current
        ? Math.round(performance.now() - openTimeRef.current)
        : undefined
      track('sheet_closed', { context, reason, duration_ms: durationMs })
      restoreFocus(triggerRef, lastFocusedRef)
      lastIntentRef.current = null
    }
    onOpenChange(nextOpen)
  }

  function handleEscape() {
    lastIntentRef.current = 'escape'
  }

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className="max-h-[90svh] max-w-lg overflow-y-auto rounded-2xl border border-border-rest p-0"
          onEscapeKeyDown={handleEscape}
        >
          <DialogHeader className="flex flex-row items-center gap-2 px-6 pb-2 pt-6">
            {headerLeft}
            <div>
              <DialogTitle>{title}</DialogTitle>
              {description && <DialogDescription>{description}</DialogDescription>}
            </div>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 px-6 pb-6">{children}</div>
        </DialogContent>
      </Dialog>
    )
  }

  // Mobile: the shared bottom sheet. It owns the gesture/focus/scroll contract
  // (drag-dismiss, focus-into-panel, a real scroller) so all 57 consumers of
  // ResponsiveSheet inherit it from one place instead of each re-deriving it.
  return (
    <BottomSheet
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      description={description}
      headerLeft={headerLeft}
      className="data-[vaul-drawer-direction=bottom]:max-h-[min(85svh,720px)]"
      onEscapeKeyDown={handleEscape}
    >
      {children}
    </BottomSheet>
  )
}
