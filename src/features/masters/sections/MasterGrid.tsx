'use client'

import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

/* ── Types ────────────────────────────────────────────────────────── */

interface MasterGridProps {
  readonly children: ReactNode
  readonly isEmpty?: boolean
  readonly isLoading?: boolean
}

/* ── Component ────────────────────────────────────────────────────── */

export function MasterGrid({ children, isEmpty, isLoading }: MasterGridProps) {
  if (isEmpty && !isLoading) return null

  return (
    <div
      className={cn(
        'mx-auto max-w-6xl px-5 sm:px-8',
        'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3',
      )}
    >
      {children}
    </div>
  )
}
