'use client'
import { CreditCard, Plus } from 'lucide-react'
import { showPaymentProcessingUi } from '@/lib/payment-visibility'
import type { SavedPaymentMethod } from '@/types/api'

interface CardSelectorProps {
  cards: SavedPaymentMethod[]
  selectedCardId: string | null
  onSelectCard: (cardId: string | null) => void
  saveNewCard: boolean
  onSaveNewCardChange: (save: boolean) => void
}

export function CardSelector({
  cards,
  selectedCardId,
  onSelectCard,
  saveNewCard,
  onSaveNewCardChange,
}: CardSelectorProps) {
  if (!showPaymentProcessingUi()) return null
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Способ оплаты</p>

      {cards.map((card) => (
        <label
          key={card.id}
          htmlFor={`payment-card-${card.id}`}
          className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
            selectedCardId === card.id ? 'border-primary bg-primary/5' : 'hover:bg-surface-tinted'
          }`}
        >
          <input
            id={`payment-card-${card.id}`}
            type="radio"
            name="payment-method"
            aria-label={`${card.cardType ?? 'Карта'} *${card.cardLast4 ?? '****'}`}
            className="sr-only"
            checked={selectedCardId === card.id}
            onChange={() => onSelectCard(card.id)}
          />
          <CreditCard className="h-5 w-5 text-text-muted shrink-0" />
          <span className="text-sm flex-1">
            {card.cardType ?? 'Карта'} *{card.cardLast4 ?? '****'}
          </span>
          {card.isDefault && (
            <span className="text-xs text-text-muted">основная</span>
          )}
          <div className={`h-4 w-4 rounded-full border-2 ${
            selectedCardId === card.id ? 'border-primary bg-primary' : 'border-muted-foreground/30'
          }`}>
            {selectedCardId === card.id && (
              <div className="h-full w-full rounded-full bg-white scale-[0.4]" />
            )}
          </div>
        </label>
      ))}

      {/* New card option */}
      <label
        htmlFor="payment-new-card"
        className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
          selectedCardId === null ? 'border-primary bg-primary/5' : 'hover:bg-surface-tinted'
        }`}
      >
        <input
          id="payment-new-card"
          type="radio"
          name="payment-method"
          aria-label="Новая карта"
          className="sr-only"
          checked={selectedCardId === null}
          onChange={() => onSelectCard(null)}
        />
        <Plus className="h-5 w-5 text-text-muted shrink-0" />
        <span className="text-sm flex-1">Новая карта</span>
        <div className={`h-4 w-4 rounded-full border-2 ${
          selectedCardId === null ? 'border-primary bg-primary' : 'border-muted-foreground/30'
        }`}>
          {selectedCardId === null && (
            <div className="h-full w-full rounded-full bg-white scale-[0.4]" />
          )}
        </div>
      </label>

      {/* Save checkbox — only when "New card" is selected */}
      {selectedCardId === null && (
        <label htmlFor="payment-save-card" className="flex items-center gap-2 pl-3 pt-1">
          <input
            id="payment-save-card"
            type="checkbox"
            aria-label="Сохранить карту для быстрой оплаты"
            checked={saveNewCard}
            onChange={(e) => onSaveNewCardChange(e.target.checked)}
            className="h-4 w-4 rounded border-muted-foreground/30"
          />
          <span className="text-xs text-text-muted">
            Сохранить карту для быстрой оплаты
          </span>
        </label>
      )}
    </div>
  )
}
