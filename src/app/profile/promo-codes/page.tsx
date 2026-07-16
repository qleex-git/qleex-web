'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { useMyPromoCodes } from '@/hooks/usePromoCode'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Tag, Copy, Check } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

const TYPE_BADGE_VARIANT: Record<string, 'default' | 'secondary' | 'outline'> = {
  REFERRAL_FRIEND: 'default',
  REFERRAL_REWARD: 'default',
  PARTNER_PROMO: 'secondary',
  MARKETING: 'outline',
}

export default function PromoCodesPage() {
  const auth = useRequireAuth()
  const { data: codes, isLoading } = useMyPromoCodes()

  if (!auth) return null

  return (
    <div className="mx-auto max-w-2xl px-5 pt-8 pb-8 sm:px-8 space-y-4">
      <h1 className="text-lg font-bold">Мои промокоды</h1>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      )}

      {!isLoading && (!codes || codes.length === 0) && (
        <div data-testid="promo-empty" className="text-center py-12">
          <div className="flex justify-center mb-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
              <Tag size={28} className="text-text-muted" />
            </div>
          </div>
          <p className="text-text-muted">У вас пока нет промокодов</p>
        </div>
      )}

      {codes && codes.length > 0 && (
        <div className="space-y-3">
          {codes.map((code) => (
            <PromoCodeCard key={code.id} code={code} />
          ))}
        </div>
      )}
    </div>
  )
}

function PromoCodeCard({ code }: { code: import('@/types/api').UserPromoCode }) {
  const [copied, setCopied] = useState(false)
  const isActive = code.availability === 'active'
  const isUsed = code.availability === 'used'

  function handleCopy() {
    navigator.clipboard.writeText(code.code)
    setCopied(true)
    toast.success('Скопировано')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div
      data-testid={`promo-card-${code.id}`}
      className={`rounded-2xl border p-4 space-y-2 ${
        isActive ? 'bg-card' : 'bg-surface-tinted/30 opacity-70'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <Badge variant={TYPE_BADGE_VARIANT[code.type] ?? 'outline'} className="text-xs">
            {code.typeLabel}
          </Badge>
          <p className="font-bold text-lg tracking-wider">{code.code}</p>
        </div>
        <button
          data-testid={`promo-copy-${code.id}`}
          onClick={handleCopy}
          className="flex h-11 w-11 items-center justify-center rounded-xl border hover:bg-surface-tinted transition-colors shrink-0"
          aria-label="Скопировать код"
        >
          {copied ? <Check size={14} className="text-state-success" /> : <Copy size={14} />}
        </button>
      </div>

      <p className="text-sm font-medium text-primary">{code.discountLabel}</p>

      <div className="flex items-center gap-2 text-xs text-text-muted">
        {code.minOrderRubles > 0 && (
          <span>от {code.minOrderRubles} ₽</span>
        )}
        {code.validUntil && (
          <span>
            до {new Date(code.validUntil).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
          </span>
        )}
        {isUsed && code.usedAt && (
          <span>
            Использован {new Date(code.usedAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
          </span>
        )}
      </div>
    </div>
  )
}
