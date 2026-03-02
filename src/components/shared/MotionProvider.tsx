'use client'

import { createContext, useContext, useMemo } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useSearchParams } from 'next/navigation'

interface MotionContextValue {
  motionOK: boolean
  reduced: boolean
  enabled: boolean
}

const MotionContext = createContext<MotionContextValue>({
  motionOK: true,
  reduced: false,
  enabled: true,
})

export function useMotion() {
  return useContext(MotionContext)
}

export function MotionProvider({
  enabled = true,
  children,
}: {
  enabled?: boolean
  children: React.ReactNode
}) {
  const reduced = useReducedMotion()
  const searchParams = useSearchParams()
  const killSwitch = searchParams.get('motion') === 'off'

  const value = useMemo<MotionContextValue>(() => {
    const eff = enabled && !killSwitch
    return {
      motionOK: eff && !reduced,
      reduced,
      enabled: eff,
    }
  }, [enabled, killSwitch, reduced])

  return (
    <MotionContext value={value}>
      {children}
    </MotionContext>
  )
}
