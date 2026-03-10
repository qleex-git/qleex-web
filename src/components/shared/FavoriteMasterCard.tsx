'use client'

import { useRouter } from 'next/navigation'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StarRating } from '@/components/shared/StarRating'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { useMotion } from '@/components/shared/MotionProvider'
import { cardEnter } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import { Shield, ShieldCheck, Star } from 'lucide-react'
import type { FavoriteMasterCard as FavoriteMasterCardType } from '@/types/api'

const BADGE_CONFIG: Record<string, { icon: typeof Shield; label: string; className: string }> = {
  experienced: { icon: Shield, label: 'Опытный', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  top_rated: { icon: Star, label: 'Топ рейтинг', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  phone_verified: { icon: ShieldCheck, label: 'Телефон подтверждён', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
}

function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

function relativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  if (days === 0) return 'сегодня'
  if (days === 1) return 'вчера'
  if (days < 7) return `${days} дн. назад`
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return `${weeks} нед. назад`
  const months = Math.floor(days / 30)
  return `${months} мес. назад`
}

function pluralize(n: number, one: string, few: string, many: string) {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

export function FavoriteMasterCard({ card, index }: { card: FavoriteMasterCardType; index?: number }) {
  const router = useRouter()
  const { master } = card
  const { motionOK } = useMotion()
  const motion = cardEnter({ index, motionOK })

  function handleRebook() {
    track('favorite_card_rebook_clicked', { masterId: master.id })
    router.push(`/masters/${master.id}?serviceId=${card.lastBookedServiceId}&source=rebook`)
  }

  function handleCardClick() {
    router.push(`/masters/${master.id}`)
  }

  return (
    <div
      data-testid={`favorite-card-${master.id}`}
      role="button"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleCardClick() } }}
      className={cn('flex flex-col h-full rounded-2xl border bg-card p-4 hover:shadow-md cursor-pointer relative', motion.className)}
      style={motion.style}
    >
      <div className="absolute top-3 right-3 z-10">
        <FavoriteButton masterId={master.id} size="sm" source="favorites_page" />
      </div>

      <div className="flex items-start gap-3">
        <Avatar className="h-14 w-14 shrink-0">
          <AvatarImage src={master.avatarUrl} alt={master.displayName} />
          <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
            {initials(master.displayName)}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0 pr-8">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="font-semibold leading-tight truncate">{master.displayName}</p>
            {master.premium && (
              <Badge className="shrink-0 rounded-md bg-amber-500/15 text-amber-600 border-amber-500/20 text-[10px] px-1.5 py-0 font-semibold">
                Premium
              </Badge>
            )}
            {master.badges?.map((badge) => {
              const cfg = BADGE_CONFIG[badge]
              if (!cfg) return null
              const Icon = cfg.icon
              return (
                <Badge key={badge} className={cn('shrink-0 rounded-md text-[10px] px-1.5 py-0 font-semibold flex items-center gap-0.5', cfg.className)}>
                  <Icon size={10} />
                  {cfg.label}
                </Badge>
              )
            })}
          </div>

          {master.averageRating != null && master.reviewCount > 0 && (
            <div className="flex items-center gap-1 mt-0.5">
              <StarRating value={master.averageRating} size="sm" readonly />
              <span className="text-xs text-muted-foreground">({master.reviewCount})</span>
            </div>
          )}

          {card.lastBookedServiceTitle && card.lastBookedAt && (
            <p className="text-xs text-muted-foreground mt-1 truncate">
              {card.lastBookedServiceTitle} · {relativeDate(card.lastBookedAt)}
            </p>
          )}

          {card.completedBookingsCount > 0 && (
            <p data-testid="visit-count" className="text-xs text-muted-foreground">
              Вы были {card.completedBookingsCount} {pluralize(card.completedBookingsCount, 'раз', 'раза', 'раз')}
            </p>
          )}
        </div>
      </div>

      {card.canBookAgain ? (
        <Button
          size="lg"
          className="mt-auto pt-3 w-full rounded-xl font-medium"
          data-testid="favorite-card-rebook-btn"
          onClick={(e) => { e.stopPropagation(); handleRebook() }}
        >
          Записаться снова
        </Button>
      ) : (
        <Button
          size="lg"
          variant="outline"
          className="mt-auto pt-3 w-full rounded-xl font-medium"
          onClick={(e) => { e.stopPropagation(); handleCardClick() }}
        >
          Записаться
        </Button>
      )}
    </div>
  )
}
