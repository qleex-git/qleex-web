'use client'

import { KPICard } from './KPICard'
import { formatKopecks } from '@/lib/format'

interface MoneyKPICardProps {
  title: string
  kopecks: number
  delta?: number | null
  icon?: React.ReactNode
  className?: string
}

export function MoneyKPICard({ title, kopecks, delta, icon, className }: MoneyKPICardProps) {
  return (
    <KPICard
      title={title}
      value={formatKopecks(kopecks)}
      delta={delta}
      icon={icon}
      className={className}
    />
  )
}
