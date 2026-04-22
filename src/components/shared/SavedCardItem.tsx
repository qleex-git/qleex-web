'use client'
import { CreditCard, Star, Trash2, MoreVertical } from 'lucide-react'
import type { SavedPaymentMethod } from '@/types/api'
import { Button } from '@/components/ui/button'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

// Map card types to display names
const CARD_BRANDS: Record<string, string> = {
  Visa: 'Visa',
  MasterCard: 'MasterCard',
  Mir: 'Мир',
  Maestro: 'Maestro',
  UnionPay: 'UnionPay',
}

interface SavedCardItemProps {
  card: SavedPaymentMethod
  onSetDefault?: (id: string) => void
  onRemove?: (id: string) => void
}

export function SavedCardItem({ card, onSetDefault, onRemove }: SavedCardItemProps) {
  if (!showPaymentProcessingUi()) return null
  const brand = card.cardType ? (CARD_BRANDS[card.cardType] ?? card.cardType) : 'Карта'
  const expiry = card.cardExpiryMonth && card.cardExpiryYear
    ? `${String(card.cardExpiryMonth).padStart(2, '0')}/${String(card.cardExpiryYear).slice(-2)}`
    : null

  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-md bg-surface-tinted">
        <CreditCard className="h-5 w-5 text-text-muted" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm">{brand} *{card.cardLast4 ?? '****'}</span>
          {card.isDefault && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              <Star className="h-3 w-3" /> Основная
            </span>
          )}
        </div>
        {expiry && <p className="text-xs text-text-muted">до {expiry}</p>}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!card.isDefault && onSetDefault && (
            <DropdownMenuItem onClick={() => onSetDefault(card.id)}>
              <Star className="mr-2 h-4 w-4" /> Сделать основной
            </DropdownMenuItem>
          )}
          {onRemove && (
            <DropdownMenuItem
              className="text-state-error focus:text-state-error"
              onClick={() => onRemove(card.id)}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Удалить
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
