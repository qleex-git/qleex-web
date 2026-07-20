'use client'

import { cn } from '@/lib/utils'
import type { FunnelStep } from '@/types/admin'

const STEP_LABELS: Record<string, string> = {
  page_view: 'Просмотр страницы',
  master_profile_viewed: 'Просмотр мастера',
  booking_started: 'Начало записи',
  booking_confirmed: 'Подтверждение',
  booking_success: 'Запись создана',
}

interface FunnelChartProps {
  steps: FunnelStep[]
}

export function FunnelChart({ steps }: FunnelChartProps) {
  const maxCount = steps[0]?.count || 1

  return (
    <div className="space-y-3">
      {steps.map((step, i) => {
        const width = Math.max((step.count / maxCount) * 100, 4)
        return (
          <div key={step.name}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-medium">{STEP_LABELS[step.name] ?? step.name}</span>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">{step.count}</span>
                {step.conversionFromPrevious != null && i > 0 && (
                  <span
                    className={cn(
                      'text-xs font-medium rounded-md px-1.5 py-0.5',
                      step.conversionFromPrevious >= 50
                        ? 'bg-state-success/10 text-state-success'
                        : step.conversionFromPrevious >= 20
                          ? 'bg-state-warning/10 text-state-warning'
                          : 'bg-state-error/10 text-state-error'
                    )}
                  >
                    {step.conversionFromPrevious.toFixed(1)}%
                  </span>
                )}
              </div>
            </div>
            <div className="h-8 rounded-lg bg-surface-tinted overflow-hidden">
              <div
                className="h-full rounded-lg bg-primary/80 transition-all duration-500"
                style={{ width: `${width}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
