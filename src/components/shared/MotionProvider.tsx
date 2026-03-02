'use client'

import { createContext, useContext, useMemo } from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { useConnection } from '@/hooks/useConnection'
import { useSearchParams } from 'next/navigation'

interface MotionContextValue {
  motionOK: boolean
  reduced: boolean
  enabled: boolean
  slowConnection: boolean
}

const MotionContext = createContext<MotionContextValue>({
  motionOK: true,
  reduced: false,
  enabled: true,
  slowConnection: false,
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
  const { slow: slowConnection } = useConnection()
  const searchParams = useSearchParams()
  const killSwitch = searchParams.get('motion') === 'off'

  const value = useMemo<MotionContextValue>(() => {
    const eff = enabled && !killSwitch
    return {
      motionOK: eff && !reduced && !slowConnection,
      reduced,
      enabled: eff,
      slowConnection,
    }
  }, [enabled, killSwitch, reduced, slowConnection])

  return (
    <MotionContext value={value}>
      {children}
    </MotionContext>
  )
}
