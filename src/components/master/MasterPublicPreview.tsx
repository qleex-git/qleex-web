'use client'

import { Star, MapPin } from 'lucide-react'
import type { MasterProfile } from '@/types/api'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'

/**
 * "Так вас видят клиенты" — a read-only mini-card built from the master's OWN profile, mirroring
 * the essentials of the public catalog card (avatar, name, city, rating, services, from-price).
 * Lives on the Продвижение hub so edits feel impactful → motivates completion.
 */
export function MasterPublicPreview({ profile }: { profile: MasterProfile }) {
  const activeServices = (profile.services ?? []).filter((s) => s.active !== false)
  // Guard against a null/undefined price yielding NaN from Math.min.
  const pricedServices = activeServices.filter((s) => typeof s.price === 'number')
  const minPrice = pricedServices.length ? Math.min(...pricedServices.map((s) => s.price)) : null
  const initials = profile.displayName.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()

  return (
    <div>
      <p className="mb-2 text-[12px] font-medium text-muted-foreground">Так вас видят клиенты</p>
      <div className="rounded-2xl border border-border-rest bg-white p-4">
        <div className="flex gap-3">
          <Avatar className="h-14 w-14 shrink-0 rounded-xl">
            {profile.avatarUrl && <AvatarImage src={profile.avatarUrl} alt={profile.displayName} className="object-cover" />}
            <AvatarFallback className="rounded-xl bg-primary/10 text-primary font-semibold">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[15px] font-semibold text-foreground">{profile.displayName}</p>
              {profile.averageRating != null && profile.reviewCount > 0 && (
                <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-foreground">
                  <Star size={13} className="fill-amber-400 text-amber-400" />
                  {profile.averageRating.toFixed(1)}
                  <span className="text-muted-foreground">({profile.reviewCount})</span>
                </span>
              )}
            </div>
            {profile.city && (
              <p className="mt-0.5 flex items-center gap-1 text-[12px] text-muted-foreground">
                <MapPin size={12} /> {profile.city}
              </p>
            )}
            {profile.bio && <p className="mt-1.5 line-clamp-2 text-[12px] text-foreground/70">{profile.bio}</p>}
          </div>
        </div>

        {(activeServices.length > 0 || minPrice != null) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {activeServices.slice(0, 3).map((s) => (
              <span key={s.id} className="rounded-full bg-surface-tinted px-2.5 py-1 text-[11px] text-foreground/70">{s.title}</span>
            ))}
            {minPrice != null && (
              <span className="ml-auto text-[13px] font-semibold text-foreground">от {minPrice.toLocaleString('ru-RU')} ₽</span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
