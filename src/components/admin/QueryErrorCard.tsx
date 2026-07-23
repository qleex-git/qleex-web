'use client'

import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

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
    <Card variant="flat" padding="lg" className="items-center gap-3 text-center" data-testid="query-error-card">
      <AlertCircle size={32} className="text-state-error" />
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-text-muted">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="rounded-xl mt-1" onClick={onRetry}>
          Повторить
        </Button>
      )}
    </Card>
  )
}
