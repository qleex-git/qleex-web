import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { StarRating } from '@/components/shared/StarRating'
import { Instagram, MapPin, Music2, Shield, ShieldCheck, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { instagramUrl, tiktokUrl } from '@/lib/social'
import { TrustSignals } from '@/components/shared/TrustSignals'
import type { MasterProfile } from '@/types/api'

const BADGE_CONFIG: Record<string, { icon: typeof Shield; label: string; className: string }> = {
  experienced: { icon: Shield, label: 'Опытный', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  top_rated: { icon: Star, label: 'Топ рейтинг', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  phone_verified: { icon: ShieldCheck, label: 'Телефон подтверждён', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
}

export function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

interface MasterProfileHeaderProps {
  displayName: string
  avatarUrl?: string
  city?: string
  bio?: string
  averageRating?: number
  reviewCount: number
  premium: boolean
  badges: string[]
  trust?: MasterProfile['trust']
  cancellationWindowHours: number
  socialInstagram?: string
  socialTiktok?: string
  rebookLabel?: string
  onRebookClick?: () => void
}

export function MasterProfileHeader({
  displayName,
  avatarUrl,
  city,
  bio,
  averageRating,
  reviewCount,
  premium,
  badges,
  trust,
  cancellationWindowHours,
  socialInstagram,
  socialTiktok,
  rebookLabel,
  onRebookClick,
}: MasterProfileHeaderProps) {
  return (
    <div className="px-4">
      <div className="flex items-start gap-4">
        <Avatar className="h-20 w-20 shrink-0 ring-2 ring-primary/20">
          <AvatarImage src={avatarUrl} alt={displayName} />
          <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
            {initials(displayName)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0 pt-1">
          <div className="flex items-center gap-2">
            <h1 data-testid="master-profile-name" className="text-xl font-bold font-display">{displayName}</h1>
            {premium && (
              <Badge className="rounded-md bg-amber-500/15 text-amber-600 border-amber-500/20 text-xs px-2 py-0.5 font-semibold">
                Premium
              </Badge>
            )}
            {badges?.map((badge) => {
              const cfg = BADGE_CONFIG[badge]
              if (!cfg) return null
              const Icon = cfg.icon
              return (
                <Badge key={badge} data-testid={`badge-${badge}`} className={cn('rounded-md text-xs px-2 py-0.5 font-semibold flex items-center gap-1', cfg.className)}>
                  <Icon size={12} />
                  {cfg.label}
                </Badge>
              )
            })}
          </div>
          {averageRating != null && reviewCount > 0 && (
            <div className="flex items-center gap-1.5 mt-0.5">
              <StarRating value={averageRating} size="sm" readonly />
              <span className="text-xs text-muted-foreground">({reviewCount})</span>
            </div>
          )}
          {city && (
            <p data-testid="master-profile-city" className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
              <MapPin size={13} /> {city}
            </p>
          )}
          {bio && (
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{bio}</p>
          )}

          {(socialInstagram || socialTiktok) && (
            <div className="flex items-center gap-3 mt-2">
              {socialInstagram && (
                <a href={instagramUrl(socialInstagram)} target="_blank" rel="noopener noreferrer"
                   className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors duration-[--duration-micro]">
                  <Instagram size={16} /> {socialInstagram}
                </a>
              )}
              {socialTiktok && (
                <a href={tiktokUrl(socialTiktok)} target="_blank" rel="noopener noreferrer"
                   className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors duration-[--duration-micro]">
                  <Music2 size={16} /> {socialTiktok}
                </a>
              )}
            </div>
          )}

          {rebookLabel && onRebookClick && (
            <button
              data-testid="viewer-rebook-link"
              onClick={onRebookClick}
              className="text-sm text-primary mt-1.5 hover:underline text-left"
            >
              {rebookLabel}
            </button>
          )}
        </div>
      </div>

      {trust && (
        <div className="mt-3">
          <TrustSignals trust={trust} />
        </div>
      )}

      <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
        <ShieldCheck size={14} className="shrink-0" />
        <span>
          {cancellationWindowHours === 0
            ? 'Бесплатная отмена в любое время'
            : `Бесплатная отмена за ${cancellationWindowHours}ч`}
        </span>
      </div>
    </div>
  )
}
