'use client'

import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface QueryErrorCardProps {
  title?: string
  message?: string
  onRetry?: () => void
}

export function QueryErrorCard({
  title = 'Ошибка загрузки',
  message = 'Не удалось загрузить данные. Попробуйте позже.',
  onRetry,
}: QueryErrorCardProps) {
  return (
    <div className="rounded-2xl border bg-card p-6 flex flex-col items-center gap-3 text-center" data-testid="query-error-card">
      <AlertCircle size={32} className="text-destructive" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="rounded-xl mt-1" onClick={onRetry}>
          Повторить
        </Button>
      )}
    </div>
  )
}
