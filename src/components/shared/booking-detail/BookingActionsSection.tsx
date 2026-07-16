'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Loader2, MessageCircle } from 'lucide-react'
import { showTipsUi } from '@/lib/payment-visibility'
import type { ActionsModel } from './bookingPolicy'

interface MutationStates {
  cancel: { isPending: boolean }
  confirm: { isPending: boolean }
  complete: { isPending: boolean }
  noShow: { isPending: boolean }
  arrive: { isPending: boolean }
}

interface BookingActionsSectionProps {
  actionsModel: ActionsModel
  userRole: 'CLIENT' | 'MASTER'
  isMutating: boolean
  mutations: MutationStates
  onCancel: () => void
  onConfirm: () => void
  onComplete: () => void
  onNoShow: () => void
  onArrive: () => void
  onReschedule: () => void
  onReview: () => void
  onTip: () => void
  onRebook: () => void
  onChat: () => void
  onClientCard: () => void
  onHelp: () => void
}

export function BookingActionsSection({
  actionsModel: am,
  userRole,
  isMutating,
  mutations,
  onCancel,
  onConfirm,
  onComplete,
  onNoShow,
  onArrive,
  onReschedule,
  onReview,
  onTip,
  onRebook,
  onChat,
  onClientCard,
  onHelp,
}: BookingActionsSectionProps) {
  return (
    <div className="space-y-2 pt-1">
      {/* CLIENT actions */}
      {am.canCancel && userRole === 'CLIENT' && (
        <Button
          data-testid="detail-cancel-btn"
          variant="outline"
          className="w-full rounded-xl text-state-error border-state-error/30 hover:bg-state-error/5"
          onClick={onCancel}
          disabled={mutations.cancel.isPending}
        >
          {mutations.cancel.isPending
            ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отменяем...</>
            : 'Отменить запись'}
        </Button>
      )}

      {am.canReschedule && (
        <Button
          data-testid="detail-reschedule-btn"
          variant="outline"
          className="w-full rounded-xl"
          onClick={onReschedule}
        >
          Перенести запись
        </Button>
      )}

      {am.rescheduleBlockedReason && (
        <p data-testid="reschedule-blocked-reason" className="text-xs text-text-muted text-center">
          {am.rescheduleBlockedReason}
        </p>
      )}

      {am.canChat && (
        <Button
          data-testid="detail-chat-btn"
          variant="outline"
          className="w-full rounded-xl relative"
          onClick={onChat}
        >
          <MessageCircle className="size-4 mr-1.5" />
          Написать
          {am.unreadChatCount > 0 && (
            <Badge variant="destructive" className="ml-2 rounded-full text-xs px-1.5 min-w-[20px]">
              {am.unreadChatCount}
            </Badge>
          )}
        </Button>
      )}

      {am.canReview && (
        <Button
          data-testid="detail-review-btn"
          variant="outline"
          className="w-full rounded-xl"
          onClick={onReview}
        >
          Оценить визит
        </Button>
      )}

      {showTipsUi() && am.canTip && (
        <Button
          data-testid="detail-tip-btn"
          variant="outline"
          className="w-full rounded-xl"
          onClick={onTip}
        >
          Оставить чаевые
        </Button>
      )}

      {showTipsUi() && am.hasTip && (
        <p data-testid="detail-tip-sent" className="text-xs text-state-success text-center">
          Чаевые отправлены
        </p>
      )}

      {am.canBookAgain && (
        <Button
          data-testid="detail-rebook-btn"
          variant="outline"
          className="w-full rounded-xl"
          onClick={onRebook}
        >
          Записаться снова
        </Button>
      )}

      {/* MASTER actions */}
      {am.canConfirm && (
        <Button
          data-testid="detail-confirm-btn"
          className="w-full rounded-xl"
          onClick={onConfirm}
          disabled={isMutating}
        >
          {mutations.confirm.isPending
            ? <><Loader2 className="size-4 animate-spin mr-1.5" />Подтверждаем...</>
            : 'Подтвердить'}
        </Button>
      )}

      {am.canArrive && (
        <Button
          data-testid="detail-arrive-btn"
          className="w-full rounded-xl"
          onClick={onArrive}
          disabled={isMutating}
        >
          {mutations.arrive.isPending
            ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отмечаем...</>
            : 'Клиент пришёл'}
        </Button>
      )}

      {am.canComplete && (
        <Button
          data-testid="detail-complete-btn"
          className="w-full rounded-xl"
          onClick={onComplete}
          disabled={isMutating}
        >
          {mutations.complete.isPending
            ? <><Loader2 className="size-4 animate-spin mr-1.5" />Завершаем...</>
            : 'Завершить визит'}
        </Button>
      )}

      {am.canNoShow && (
        <Button
          data-testid="detail-noshow-btn"
          variant="outline"
          className="w-full rounded-xl"
          onClick={onNoShow}
          disabled={isMutating}
        >
          {mutations.noShow.isPending
            ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отмечаем...</>
            : 'Не пришёл'}
        </Button>
      )}

      {am.canMasterCancel && (
        <Button
          data-testid="detail-master-cancel-btn"
          variant="outline"
          className="w-full rounded-xl text-state-error border-state-error/30 hover:bg-state-error/5"
          onClick={onCancel}
          disabled={isMutating}
        >
          {mutations.cancel.isPending
            ? <><Loader2 className="size-4 animate-spin mr-1.5" />Отменяем...</>
            : 'Отменить запись'}
        </Button>
      )}

      {am.showClientCard && (
        <Button
          data-testid="detail-client-card-btn"
          variant="ghost"
          className="w-full text-sm"
          onClick={onClientCard}
        >
          Карточка клиента &rarr;
        </Button>
      )}

      <Button
        data-testid="detail-help-btn"
        variant="ghost"
        className="w-full rounded-xl text-text-muted"
        onClick={onHelp}
      >
        Нужна помощь
      </Button>
    </div>
  )
}
