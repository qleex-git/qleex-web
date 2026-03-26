'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useCreateTicket } from '@/hooks/useTickets'
import type { TicketCategory, TicketSource, TicketType } from '@/types/api'

interface Scenario {
  label: string
  category: TicketCategory
  type: TicketType
  severity?: 'URGENT'
  placeholder: string
}

const BOOKING_SCENARIOS: Scenario[] = [
  { label: 'Проблема с оплатой', category: 'PAYMENT', type: 'COMPLAINT', placeholder: 'Опишите проблему с оплатой...' },
  { label: 'Мастер опоздал', category: 'LATENESS', type: 'COMPLAINT', placeholder: 'Насколько опоздал мастер?...' },
  { label: 'Качество услуги', category: 'QUALITY', type: 'COMPLAINT', placeholder: 'Что именно не устроило?...' },
  { label: 'Мастер не пришёл', category: 'NO_SHOW', type: 'COMPLAINT', placeholder: 'Расскажите подробнее...' },
  { label: 'Небезопасная ситуация', category: 'SAFETY', type: 'COMPLAINT', severity: 'URGENT', placeholder: 'Опишите ситуацию...' },
  { label: 'Другое', category: 'OTHER', type: 'COMPLAINT', placeholder: 'Опишите проблему...' },
]

const GENERAL_SCENARIOS: Scenario[] = [
  { label: 'Вопрос по аккаунту', category: 'ACCOUNT', type: 'GENERAL', placeholder: 'Какой вопрос по аккаунту?...' },
  { label: 'Проблема с оплатой', category: 'PAYMENT', type: 'GENERAL', placeholder: 'Опишите проблему с оплатой...' },
  { label: 'Техническая проблема', category: 'TECHNICAL', type: 'GENERAL', placeholder: 'Что произошло?...' },
  { label: 'Другое', category: 'OTHER', type: 'GENERAL', placeholder: 'Опишите ваш вопрос...' },
]

interface Props {
  bookingId?: string
  bookingLabel?: string
  source?: TicketSource
  onSuccess?: () => void
}

export function CreateTicketForm({ bookingId, bookingLabel, source, onSuccess }: Props) {
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [message, setMessage] = useState('')
  const createTicket = useCreateTicket()

  const scenarios = bookingId ? BOOKING_SCENARIOS : GENERAL_SCENARIOS

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!scenario || !message.trim()) return

    const subject = bookingLabel
      ? `${scenario.label} — ${bookingLabel}`
      : scenario.label

    createTicket.mutate({
      type: scenario.type,
      category: scenario.category,
      severity: scenario.severity,
      source: source ?? 'DIRECT',
      bookingId,
      message: message.trim(),
      subject,
    }, {
      onSuccess: () => onSuccess?.(),
    })
  }

  // Step 1: Scenario selection
  if (!scenario) {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium text-muted-foreground">Что случилось?</p>
        <div className="flex flex-wrap gap-2">
          {scenarios.map((s) => (
            <button
              key={s.category + s.type}
              data-testid="scenario-chip"
              onClick={() => setScenario(s)}
              className="rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium hover:bg-muted/40 transition-colors duration-[--duration-micro]"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  // Step 2: Message input
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setScenario(null)}
          className="text-sm text-primary hover:underline"
        >
          &larr; Назад
        </button>
        <span className="text-sm font-medium">{scenario.label}</span>
      </div>

      <textarea
        data-testid="ticket-message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder={scenario.placeholder}
        rows={5}
        className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 resize-none"
        required
      />

      <Button
        type="submit"
        className="w-full rounded-2xl h-11 font-semibold"
        disabled={createTicket.isPending || !message.trim()}
      >
        {createTicket.isPending ? 'Отправляем...' : 'Отправить'}
      </Button>
    </form>
  )
}
