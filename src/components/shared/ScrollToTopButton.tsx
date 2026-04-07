'use client'

import { useState, useEffect, useCallback } from 'react'
import { ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMotion } from '@/components/shared/MotionProvider'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { hapticTap } from '@/lib/haptics'
import { track } from '@/lib/analytics'

interface ScrollToTopButtonProps {
  page: string
}

export function ScrollToTopButton({ page }: ScrollToTopButtonProps) {
  const [visible, setVisible] = useState(false)
  const { motionOK } = useMotion()
  const isDesktop = useMediaQuery('(min-width: 768px)')

  useEffect(() => {
    if (isDesktop) return

    let ticking = false
    function handleScroll() {
      if (ticking) return
      ticking = true
      requestAnimationFrame(() => {
        const threshold = window.innerHeight * 1.5
        const pageShort = document.documentElement.scrollHeight < window.innerHeight * 2
        const drawerOpen = !!document.querySelector('[data-vaul-overlay]')
        setVisible(window.scrollY > threshold && !pageShort && !drawerOpen)
        ticking = false
      })
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [isDesktop])

  const scrollToTop = useCallback(() => {
    hapticTap()
    window.scrollTo({ top: 0, behavior: motionOK ? 'smooth' : 'instant' })
    track('scroll_to_top_clicked', { page })
  }, [motionOK, page])

  if (isDesktop || !visible) return null

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={scrollToTop}
      aria-label="Наверх"
      data-testid="scroll-to-top"
      className="fixed right-4 z-40 h-11 w-11 rounded-full bg-surface-base/80 shadow-md backdrop-blur transition-opacity"
      style={{
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5rem)',
      }}
    >
      <ChevronUp className="h-5 w-5" />
    </Button>
  )
}
