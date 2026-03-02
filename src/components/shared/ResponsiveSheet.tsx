'use client'

import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '@/components/ui/drawer'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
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
  children: ReactNode
}

export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  description,
  context,
  triggerRef,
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
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="bottom"
          className="rounded-t-3xl max-h-[min(85svh,720px)]"
          showCloseButton={false}
          onEscapeKeyDown={handleEscape}
        >
          <SheetHeader className="pb-2">
            <SheetTitle>{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </SheetHeader>
          <div className="overflow-y-auto flex-1">{children}</div>
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <Drawer open={open} onOpenChange={handleOpenChange}>
      <DrawerContent
        className="max-h-[min(85svh,720px)]"
        onEscapeKeyDown={handleEscape}
      >
        <DrawerHeader className="pb-2">
          <DrawerTitle>{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        <div className="overflow-y-auto overscroll-contain flex-1 px-4 pb-[calc(1rem+var(--sai-bottom))]">
          {children}
        </div>
      </DrawerContent>
    </Drawer>
  )
}
