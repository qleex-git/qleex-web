'use client'

import { useRef, type ReactNode } from 'react'
import { Loader2, ArrowDown, ArrowUp } from 'lucide-react'
import { usePullToRefresh } from '@/hooks/usePullToRefresh'
import { track } from '@/lib/analytics'
import { handleMutationError } from '@/lib/handle-mutation-error'

interface PullToRefreshWrapperProps {
  onRefresh: () => Promise<void>
  enabled?: boolean
  page: string
  children: ReactNode
}

export function PullToRefreshWrapper({
  onRefresh,
  enabled = true,
  page,
  children,
}: PullToRefreshWrapperProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  const { pulling, pullDistance, refreshing, armed } = usePullToRefresh(
    containerRef,
    {
      onRefresh: async () => {
        track('pull_refresh_triggered', { page })
        try {
          await onRefresh()
        } catch (err) {
          track('pull_refresh_failed', { page })
          handleMutationError(err, 'Не удалось обновить')
          throw err
        }
      },
      enabled,
    },
  )

  const showIndicator = pullDistance > 0 || refreshing

  return (
    <div
      ref={containerRef}
      data-testid="pull-container"
      style={{ overscrollBehaviorY: 'contain' }}
    >
      {/* Pull indicator */}
      <div
        data-testid="pull-to-refresh"
        className="flex items-center justify-center overflow-hidden"
        style={{
          height: showIndicator ? pullDistance : 0,
          opacity: refreshing ? 1 : pullDistance / 80,
          transition: pulling ? 'none' : 'height 0.3s ease, opacity 0.3s ease',
        }}
      >
        {refreshing ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <Loader2
              data-testid="pull-spinner"
              className="h-4 w-4 animate-spin"
            />
            <span data-testid="pull-label">Обновление…</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {armed ? (
              <ArrowUp className="h-4 w-4" />
            ) : (
              <ArrowDown className="h-4 w-4" />
            )}
            <span data-testid="pull-label">
              {armed ? 'Отпустите для обновления' : 'Потяните для обновления'}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div
        style={{
          transform: pulling ? `translateY(0)` : undefined,
          transition: pulling ? 'none' : 'transform 0.3s ease',
        }}
      >
        {children}
      </div>
    </div>
  )
}
