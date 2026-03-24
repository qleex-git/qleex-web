'use client'

import { VariantSelector } from '@/components/shared/VariantSelector'
import { cn } from '@/lib/utils'
import type { ServiceVariant } from '@/types/api'

interface BookingStepVariantProps {
  variants: ServiceVariant[]
  selected: ServiceVariant | null
  className?: string
  onSelectVariant: (variant: ServiceVariant) => void
}

export function BookingStepVariant({ variants, selected, className, onSelectVariant }: BookingStepVariantProps) {
  return (
    <div key="variant" className={cn('space-y-4', className)}>
      <VariantSelector
        variants={variants}
        selected={selected}
        onSelect={onSelectVariant}
      />
    </div>
  )
}
