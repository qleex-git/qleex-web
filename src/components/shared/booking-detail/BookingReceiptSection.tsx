'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Receipt } from 'lucide-react'
import { cn } from '@/lib/utils'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
import type { Booking } from '@/types/api'

interface BookingReceiptSectionProps {
  booking: Booking
}

const CARD_ICONS: Record<string, string> = {
  Visa: '💳 Visa',
  MasterCard: '💳 Mastercard',
  Mir: '💳 Мир',
}

function formatCardLabel(cardType?: string | null, cardLast4?: string | null): string | null {
  if (!cardLast4) return null
  const brand = cardType ? (CARD_ICONS[cardType] ?? `💳 ${cardType}`) : '💳 Карта'
  return `${brand} •••• ${cardLast4}`
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatPrice(amount: number): string {
  if (amount < 0) return `−${Math.abs(amount).toLocaleString('ru-RU')} ₽`
  return `${amount.toLocaleString('ru-RU')} ₽`
}

export function BookingReceiptSection({ booking }: BookingReceiptSectionProps) {
  const [open, setOpen] = useState(false)
  const receipt = booking.receipt
  if (!receipt) return null
  // Offline Settlement Mode — no platform receipt exists; defense-in-depth.
  if (!showPaymentProcessingUi()) return null

  const cardLabel = formatCardLabel(receipt.cardType, receipt.cardLast4)

  return (
    <div data-testid="booking-receipt-section">
      <Button
        data-testid="receipt-toggle-btn"
        variant="ghost"
        className="w-full justify-between rounded-xl text-sm font-normal px-3 py-2 h-auto"
        onClick={() => setOpen(!open)}
      >
        <span className="flex items-center gap-2 text-text-muted">
          <Receipt size={16} />
          Чек
        </span>
        <span className="font-semibold">{formatPrice(receipt.total)}</span>
      </Button>

      {open && (
        <Card
          data-testid="receipt-details"
          variant="flat"
          padding="none"
          className="mx-1 mt-1 rounded-xl px-4 py-3 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200"
        >
          {/* Line items */}
          <div className="space-y-1.5">
            {receipt.lines.map((line, i) => (
              <div
                key={i}
                className={cn(
                  'flex justify-between text-sm',
                  line.type === 'DISCOUNT' && 'text-state-success',
                  line.type === 'TIP' && 'text-text-muted',
                )}
              >
                <span className="truncate mr-2">{line.label}</span>
                <span className="shrink-0 tabular-nums">{formatPrice(line.amount)}</span>
              </div>
            ))}
          </div>

          {/* Divider + Total */}
          <div className="border-t pt-2 flex justify-between font-semibold text-sm">
            <span>Итого</span>
            <span className="tabular-nums">{formatPrice(receipt.total)}</span>
          </div>

          {/* Payment method + date */}
          <div className="space-y-1 text-xs text-text-muted">
            {cardLabel && <p data-testid="receipt-card">{cardLabel}</p>}
            {receipt.paidAt && <p data-testid="receipt-date">Оплачено {formatDate(receipt.paidAt)}</p>}
          </div>
        </Card>
      )}
    </div>
  )
}
