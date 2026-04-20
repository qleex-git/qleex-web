'use client'
import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus, CreditCard } from 'lucide-react'
import { useCards, useBindCard, useSetDefaultCard, useRemoveCard } from '@/hooks/useCards'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { getDeviceId } from '@/lib/device-id'
import { isAllowedPaymentUrl } from '@/hooks/usePayment'
import { SavedCardItem } from '@/components/shared/SavedCardItem'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import type { SavedPaymentMethod } from '@/types/api'

const UNDO_WINDOW_MS = 5000

export default function CardsPage() {
  useRequireAuth()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { data: cards = [], isLoading } = useCards()
  const bindCard = useBindCard()
  const setDefault = useSetDefaultCard()
  const removeCard = useRemoveCard()

  // Tracks pending Gmail-style deletes: card id → timeout handle. The server
  // call fires only after UNDO_WINDOW_MS, giving the user a real undo that
  // cancels the request instead of trying to reverse a server-side deactivation.
  const pendingDeletesRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const handleBind = async () => {
    try {
      const result = await bindCard.mutateAsync(getDeviceId())
      if (result.confirmationUrl && isAllowedPaymentUrl(result.confirmationUrl)) {
        window.location.href = result.confirmationUrl
      }
    } catch {
      toast.error('Не удалось привязать карту')
    }
  }

  const handleRemove = (id: string) => {
    const current = queryClient.getQueryData<SavedPaymentMethod[]>(['cards'])
    if (!current?.some(c => c.id === id)) return

    // Optimistic UI — hide the card immediately.
    queryClient.setQueryData<SavedPaymentMethod[]>(['cards'], prev => prev?.filter(c => c.id !== id) ?? [])

    // Schedule the real deletion.
    const timer = setTimeout(() => {
      pendingDeletesRef.current.delete(id)
      removeCard.mutate(id, {
        onError: () => {
          toast.error('Не удалось удалить карту')
          queryClient.invalidateQueries({ queryKey: ['cards'] })
        },
      })
    }, UNDO_WINDOW_MS)
    pendingDeletesRef.current.set(id, timer)

    toast('Карта удалена', {
      duration: UNDO_WINDOW_MS,
      action: {
        label: 'Отменить',
        onClick: () => {
          const pending = pendingDeletesRef.current.get(id)
          if (!pending) return
          clearTimeout(pending)
          pendingDeletesRef.current.delete(id)
          // Refetch to restore the card from the server (it was never actually deleted).
          queryClient.invalidateQueries({ queryKey: ['cards'] })
        },
      },
    })
  }

  const handleSetDefault = (id: string) => {
    setDefault.mutate(id, {
      onError: () => toast.error('Не удалось сменить основную карту'),
    })
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8">
      <div className="flex items-center gap-3 mb-6">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="font-display text-[20px] font-semibold text-foreground">Сохранённые карты</h1>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map(i => (
            <div key={i} className="h-16 rounded-lg bg-surface-tinted animate-pulse" />
          ))}
        </div>
      ) : cards.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
            <CreditCard className="h-8 w-8 text-text-muted" />
          </div>
          <div>
            <p className="font-medium">Нет сохранённых карт</p>
            <p className="text-sm text-text-muted mt-1">
              Добавьте карту для быстрой оплаты записей
            </p>
          </div>
          <Button onClick={handleBind} disabled={bindCard.isPending}>
            <Plus className="mr-2 h-4 w-4" />
            Добавить карту
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {cards.map(card => (
            <SavedCardItem
              key={card.id}
              card={card}
              onSetDefault={handleSetDefault}
              onRemove={handleRemove}
            />
          ))}
          <Button
            variant="outline"
            className="w-full"
            onClick={handleBind}
            disabled={bindCard.isPending}
          >
            <Plus className="mr-2 h-4 w-4" />
            Добавить карту
          </Button>
        </div>
      )}
    </div>
  )
}
