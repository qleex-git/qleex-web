'use client'

import Link from 'next/link'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'

export function StatCard({ label, value, sub, icon, color }: { label: string; value: number | string; sub: string; icon?: React.ReactNode; color?: string }) {
  return (
    <Card variant="flat" className="gap-0 p-4">
      <div className="flex items-center gap-2">
        {icon && <span className={color ?? 'text-primary'}>{icon}</span>}
        <p className="text-sm font-medium text-foreground/70">{label}</p>
      </div>
      <p className="mt-1.5 font-display text-2xl font-bold text-foreground truncate">{value}</p>
      <p className="text-sm text-foreground/50">{sub}</p>
    </Card>
  )
}

export function QuickAction({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link href={href}>
      <div className="flex items-center gap-2.5 rounded-2xl border border-border-rest bg-card px-4 py-3 transition-all duration-200 hover:shadow-[var(--shadow-elevated)]">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-tinted text-primary">
          {icon}
        </div>
        <span className="text-sm font-medium text-foreground">{label}</span>
      </div>
    </Link>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-40 rounded-xl motion-shimmer" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl motion-shimmer" />
        ))}
      </div>
      <div className="h-64 rounded-2xl motion-shimmer" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-14 rounded-2xl motion-shimmer" />
        ))}
      </div>
    </div>
  )
}

export function DeltaBadge({ value }: { value: number | null | undefined }) {
  if (value == null) return null
  const isPositive = value > 0
  const isZero = value === 0
  return (
    <span className={cn(
      'ml-1.5 inline-flex items-center rounded-full px-1.5 py-0.5 text-xs font-semibold',
      isZero && 'bg-foreground/5 text-foreground/40',
      isPositive && 'bg-state-success/10 text-state-success',
      !isPositive && !isZero && 'bg-state-error/10 text-state-error',
    )}>
      {isPositive ? '↑' : isZero ? '=' : '↓'}{Math.abs(Math.round(value))}%
    </span>
  )
}
