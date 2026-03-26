'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StarRating } from '@/components/shared/StarRating'
import { useMotion } from '@/components/shared/MotionProvider'
import { useSeenIds } from '@/hooks/useSeenIds'
import { cardEnter, pressable } from '@/lib/motion'
import { cn } from '@/lib/utils'
import { Clock, MapPin, Shield, ShieldCheck, Star } from 'lucide-react'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { formatNextSlot } from '@/lib/format'
import type { MasterProfileSummary } from '@/types/api'

const BADGE_CONFIG: Record<string, { icon: typeof Shield; label: string; className: string }> = {
  experienced: { icon: Shield, label: 'Опытный', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  top_rated: { icon: Star, label: 'Топ рейтинг', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  phone_verified: { icon: ShieldCheck, label: 'Телефон подтверждён', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
}

function initials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function MasterCard({ master, featured, index }: { master: MasterProfileSummary; featured?: boolean; index?: number }) {
  const router = useRouter()
  const { motionOK, slowConnection } = useMotion()
  const { isSeen, markSeen } = useSeenIds('masters')
  const motion = cardEnter({ index, motionOK, seen: isSeen(master.id) })

  useEffect(() => { if (!motionOK) markSeen(master.id) }, [motionOK, master.id, markSeen])
  const activeServices = master.services.filter((s) => s.active).slice(0, 3)
  const minPrice = master.services
    .filter((s) => s.active && s.price > 0)
    .map((s) => s.price)
    .sort((a, b) => a - b)[0]

  return (
    <div
      data-testid={`master-card-${master.id}`}
      role="button"
      tabIndex={0}
      onClick={() => router.push(`/masters/${master.id}`)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(`/masters/${master.id}`) } }}
      onAnimationEnd={() => markSeen(master.id)}
      onPointerEnter={() => { if (!slowConnection) router.prefetch(`/masters/${master.id}`) }}
      onFocus={() => { if (!slowConnection) router.prefetch(`/masters/${master.id}`) }}
      className={cn(
        'flex flex-col h-full rounded-2xl border border-border bg-card p-4 hover:shadow-md cursor-pointer transition-shadow duration-[--duration-micro]',
        pressable({ motionOK }),
        featured && 'border-amber-400/50 bg-amber-50/30 dark:bg-amber-950/20',
        motion.className,
      )}
      style={motion.style}
    >
      <div className="flex items-start gap-3 relative">
        <div className="absolute top-0 right-0 z-10">
          <FavoriteButton masterId={master.id} size="sm" source="card" />
        </div>
        <Avatar className="h-14 w-14 shrink-0">
          <AvatarImage src={master.avatarUrl} alt={master.displayName} />
          <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
            {initials(master.displayName)}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <p data-testid="master-card-name" className="font-semibold leading-tight truncate">{master.displayName}</p>
              {master.premium && (
                <Badge className="shrink-0 rounded-md bg-amber-500/15 text-amber-600 border-amber-500/20 text-[10px] px-1.5 py-0 font-semibold">
                  Premium
                </Badge>
              )}
              {featured && (
                <Badge className="shrink-0 rounded-md bg-emerald-500/15 text-emerald-600 border-emerald-500/20 text-[10px] px-1.5 py-0 font-semibold">
                  Рекомендуем
                </Badge>
              )}
              {master.onVacation && (
                <Badge className="shrink-0 rounded-md bg-orange-500/15 text-orange-600 border-orange-500/20 text-[10px] px-1.5 py-0 font-semibold">
                  В отпуске
                </Badge>
              )}
              {master.badges?.map((badge) => {
                const cfg = BADGE_CONFIG[badge]
                if (!cfg) return null
                const Icon = cfg.icon
                return (
                  <Badge key={badge} data-testid={`badge-${badge}`} className={cn('shrink-0 rounded-md text-[10px] px-1.5 py-0 font-semibold flex items-center gap-0.5', cfg.className)}>
                    <Icon size={10} />
                    {cfg.label}
                  </Badge>
                )
              })}
            </div>
            {minPrice && (
              <span className="text-xs font-medium text-primary shrink-0">от {minPrice} ₽</span>
            )}
          </div>

          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            {master.averageRating != null && master.reviewCount > 0 && (
              <div className="flex items-center gap-1">
                <StarRating value={master.averageRating} size="sm" readonly />
                <span className="text-xs text-muted-foreground">({master.reviewCount})</span>
              </div>
            )}
            {master.distanceKm != null && (
              <span data-testid="distance-badge" className="text-xs text-muted-foreground flex items-center gap-0.5">
                <MapPin size={11} />
                {master.distanceKm < 1
                  ? `${Math.round(master.distanceKm * 1000)} м`
                  : `${master.distanceKm} км`}
              </span>
            )}
          </div>
          {master.bio && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{master.bio}</p>
          )}

          {activeServices.length > 0 && (
            <div data-testid="master-card-services" className="mt-2 flex flex-wrap gap-1">
              {activeServices.map((s) => (
                <Badge key={s.id} variant="secondary" className="text-xs rounded-lg px-2 py-0.5">
                  {s.title}
                </Badge>
              ))}
              {master.services.filter((s) => s.active).length > 3 && (
                <Badge variant="outline" className="text-xs rounded-lg px-2 py-0.5">
                  +{master.services.filter((s) => s.active).length - 3}
                </Badge>
              )}
            </div>
          )}
        </div>
      </div>

      {master.nextSlotAt && (
        <p data-testid="next-slot" className="text-xs text-emerald-600 flex items-center gap-1 mt-2">
          <Clock size={12} />
          {formatNextSlot(master.nextSlotAt, master.timezone)}
        </p>
      )}

      <Button
        size="lg"
        className="mt-auto pt-3 w-full rounded-xl font-medium"
        data-testid="master-card-book-btn"
        onClick={(e) => { e.stopPropagation(); router.push(`/masters/${master.id}`) }}
      >
        Записаться
      </Button>
    </div>
  )
}

export function MasterCardSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className="h-14 w-14 rounded-full bg-muted animate-pulse shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-muted rounded animate-pulse w-3/4" />
          <div className="h-3 bg-muted rounded animate-pulse w-full" />
          <div className="h-3 bg-muted rounded animate-pulse w-2/3" />
          <div className="flex gap-1 mt-1">
            <div className="h-5 w-16 bg-muted rounded-lg animate-pulse" />
            <div className="h-5 w-20 bg-muted rounded-lg animate-pulse" />
          </div>
        </div>
      </div>
      <div className="h-11 bg-muted rounded-xl animate-pulse" />
    </div>
  )
}
