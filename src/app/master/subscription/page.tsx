'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { toast } from 'sonner'
import { Check, Crown } from 'lucide-react'
import { cn } from '@/lib/utils'

const FREE_FEATURES = [
  'Профиль в каталоге',
  'Бронирование онлайн',
  'Управление расписанием',
  'Уведомления о записях',
]

const PREMIUM_FEATURES = [
  'Всё из FREE',
  'Приоритет в каталоге',
  'Авто-подтверждение записей',
  'Расширенная аналитика',
]

export default function SubscriptionPage() {
  const qc = useQueryClient()

  const { data: subscription, isLoading } = useQuery({
    queryKey: ['master', 'subscription'],
    queryFn: () => mastersApi.getSubscription().then((r) => r.data.data),
  })

  const subscribe = useMutation({
    mutationFn: () => mastersApi.subscribe(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'subscription'] })
      toast.success('Подписка Premium активирована')
    },
    onError: () => toast.error('Ошибка активации подписки'),
  })

  const cancel = useMutation({
    mutationFn: () => mastersApi.cancelSubscription(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'subscription'] })
      toast.success('Подписка отменена')
    },
    onError: () => toast.error('Ошибка отмены подписки'),
  })

  const isPremium = subscription?.plan === 'PREMIUM' && subscription?.status === 'ACTIVE'

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-2xl">
        <div className="h-8 w-40 rounded-lg bg-muted animate-pulse" />
        <div className="grid grid-cols-2 gap-4">
          <div className="h-72 rounded-2xl bg-muted animate-pulse" />
          <div className="h-72 rounded-2xl bg-muted animate-pulse" />
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Подписка" description="Выберите план для вашего профиля" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* FREE */}
        <PlanCard
          name="Free"
          price="0 ₽"
          period="навсегда"
          features={FREE_FEATURES}
          active={!isPremium}
          current={!isPremium}
        />

        {/* PREMIUM */}
        <PlanCard
          name="Premium"
          price="990 ₽"
          period="/ месяц"
          features={PREMIUM_FEATURES}
          active={isPremium}
          current={isPremium}
          highlighted
          action={
            isPremium ? (
              <Button
                variant="outline"
                className="w-full rounded-xl mt-4"
                onClick={() => cancel.mutate()}
                disabled={cancel.isPending}
              >
                {cancel.isPending ? 'Отменяем...' : 'Отменить подписку'}
              </Button>
            ) : (
              <Button
                className="w-full rounded-xl mt-4 font-semibold"
                onClick={() => subscribe.mutate()}
                disabled={subscribe.isPending}
              >
                {subscribe.isPending ? 'Активируем...' : 'Подписаться'}
              </Button>
            )
          }
          endsAt={isPremium && subscription?.endsAt ? subscription.endsAt : undefined}
        />
      </div>
    </div>
  )
}

function PlanCard({
  name,
  price,
  period,
  features,
  current,
  highlighted,
  action,
  endsAt,
}: {
  name: string
  price: string
  period: string
  features: string[]
  active?: boolean
  current: boolean
  highlighted?: boolean
  action?: React.ReactNode
  endsAt?: string
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-5 flex flex-col',
        highlighted && 'border-amber-500/40 bg-amber-500/5',
        current && 'ring-2 ring-primary',
      )}
    >
      <div className="flex items-center gap-2">
        {highlighted && <Crown size={16} className="text-amber-500" />}
        <h3 className="font-bold text-lg">{name}</h3>
        {current && (
          <Badge variant="secondary" className="text-xs rounded-md ml-auto">
            Текущий
          </Badge>
        )}
      </div>

      <div className="mt-3">
        <span className="text-3xl font-bold">{price}</span>
        <span className="text-sm text-muted-foreground ml-1">{period}</span>
      </div>

      {endsAt && (
        <p className="text-xs text-muted-foreground mt-1">
          Действует до {new Date(endsAt).toLocaleDateString('ru-RU')}
        </p>
      )}

      <ul className="mt-4 space-y-2 flex-1">
        {features.map((f) => (
          <li key={f} className="flex items-center gap-2 text-sm">
            <Check size={14} className="text-primary shrink-0" />
            {f}
          </li>
        ))}
      </ul>

      {action}
    </div>
  )
}
