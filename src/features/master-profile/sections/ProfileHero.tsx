'use client'

/* eslint-disable @next/next/no-img-element --
 * User-uploaded avatars/portfolio photos served from backend. Migrate to
 * next/image once the backend image hostname is added to next.config.ts
 * remotePatterns (currently only localhost is whitelisted).
 */

import { useState } from 'react'
import { cn } from '@/lib/utils'
import { ChevronLeft, MapPin, Instagram, Music2, ChevronDown, Heart, Clock, Sparkles } from 'lucide-react'
import { instagramUrl, tiktokUrl } from '@/lib/social'

/* ── Badge labels ─────────────────────────────────────────────────── */

const BADGE_LABELS: Record<string, string> = {
  experienced: 'Опытный мастер',
  top_rated: 'Топ рейтинг',
}

function initials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

function formatLastActive(iso: string): string | null {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 5) return 'Онлайн'
  if (mins < 60) return `Был(а) ${mins} мин назад`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `Был(а) ${hours} ч назад`
  return null
}

/* ── Types ────────────────────────────────────────────────────────── */

interface ProfileHeroProps {
  readonly displayName: string
  readonly avatarUrl?: string
  readonly city?: string
  readonly address?: string
  readonly bio?: string
  readonly specialty?: string
  readonly averageRating?: number
  readonly reviewCount: number
  readonly badges: string[]
  readonly socialInstagram?: string
  readonly socialTiktok?: string
  readonly onVacation?: boolean
  readonly lastActiveAt?: string
  readonly favoritesCount?: number
  readonly onBack: () => void
}

/* ── Component ────────────────────────────────────────────────────── */

export function ProfileHero({
  displayName,
  avatarUrl,
  city,
  address,
  bio,
  specialty,
  averageRating,
  reviewCount,
  badges,
  socialInstagram,
  socialTiktok,
  onVacation,
  lastActiveAt,
  favoritesCount,
  onBack,
}: ProfileHeroProps) {
  const [bioExpanded, setBioExpanded] = useState(false)
  const hasBio = bio && bio.length > 0
  const visibleBadges = badges.filter(b => BADGE_LABELS[b])
  const lastActiveLabel = lastActiveAt ? formatLastActive(lastActiveAt) : null
  const isOnline = lastActiveLabel === 'Онлайн'

  return (
    <div>
      {/* ═══ TOP BAR ═══ */}
      <div className="mx-auto max-w-5xl px-5 sm:px-8 lg:px-6" style={{ paddingTop: 'calc(1rem + var(--sai-top))' }}>
        <button
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border-interactive text-text-secondary transition-colors hover:bg-surface-tinted hover:text-foreground"
          aria-label="Назад"
        >
          <ChevronLeft size={20} />
        </button>
      </div>

      {/* Vacation banner */}
      {onVacation && (
        <div className="mx-auto mt-3 max-w-5xl px-5 sm:px-8 lg:px-6">
          <div className="rounded-xl bg-state-error/10 px-4 py-2.5 text-center text-[12px] font-bold text-state-error">
            Мастер в отпуске
          </div>
        </div>
      )}

      {/* ═══ PROFILE CARD ═══ */}
      <div className="mx-auto max-w-5xl px-5 pt-5 sm:px-8 lg:px-6">
        <div className="flex gap-5 sm:gap-6">
          {/* Avatar — large */}
          <div className="relative shrink-0">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-24 w-24 rounded-2xl object-cover shadow-md sm:h-28 sm:w-28"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-surface-tinted text-2xl font-bold text-primary shadow-md sm:h-28 sm:w-28">
                {initials(displayName)}
              </div>
            )}
            {isOnline && (
              <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-[2.5px] border-white bg-state-success" />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 pt-1">
            {/* Name */}
            <h1 className="font-display text-[22px] font-bold leading-tight text-foreground sm:text-[26px]">
              {displayName}
            </h1>

            {/* Specialty */}
            {specialty && (
              <p className="mt-1 text-[14px] font-medium text-primary">{specialty}</p>
            )}

            {/* Rating */}
            {averageRating != null && reviewCount > 0 && (
              <div className="mt-2 flex items-center gap-1.5">
                <svg width="14" height="14" viewBox="0 0 14 14" className="fill-accent shrink-0">
                  <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
                </svg>
                <span className="text-[15px] font-bold text-foreground">{averageRating.toFixed(1)}</span>
                <span className="text-[13px] text-text-muted">({reviewCount})</span>
              </div>
            )}

            {/* Badges */}
            {visibleBadges.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {visibleBadges.map(badge => (
                  <span key={badge} className="inline-flex items-center gap-1 rounded-full bg-primary/8 px-2.5 py-1 text-[11px] font-semibold text-primary">
                    <Sparkles size={10} />
                    {BADGE_LABELS[badge]}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Meta row ── */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-text-secondary">
          {(address || city) && (
            <span className="flex items-center gap-1.5 font-medium">
              <MapPin size={13} className="shrink-0 text-primary" />
              {address || city}
            </span>
          )}
          {lastActiveLabel && !isOnline && (
            <span className="flex items-center gap-1">
              <Clock size={12} className="shrink-0" />
              {lastActiveLabel}
            </span>
          )}
          {isOnline && (
            <span className="flex items-center gap-1 font-medium text-state-success">
              <span className="h-2 w-2 rounded-full bg-state-success" />
              Онлайн
            </span>
          )}
          {favoritesCount != null && favoritesCount > 0 && (
            <span className="flex items-center gap-1">
              <Heart size={12} className="shrink-0" />
              {favoritesCount}
            </span>
          )}
          {/* Social links inline */}
          {socialInstagram && (
            <a
              href={instagramUrl(socialInstagram)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-text-muted transition-colors hover:text-primary"
            >
              <Instagram size={13} />
              <span className="text-[12px]">@{socialInstagram}</span>
            </a>
          )}
          {socialTiktok && (
            <a
              href={tiktokUrl(socialTiktok)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-text-muted transition-colors hover:text-primary"
            >
              <Music2 size={13} />
              <span className="text-[12px]">@{socialTiktok}</span>
            </a>
          )}
        </div>

        {/* ── Bio ── */}
        {hasBio && (
          <div className="mt-4">
            <p className={cn(
              'text-[14px] leading-relaxed text-text-deep',
              !bioExpanded && 'line-clamp-3',
            )}>
              {bio}
            </p>
            {bio!.length > 140 && !bioExpanded && (
              <button
                onClick={() => setBioExpanded(true)}
                className="mt-1 flex items-center gap-0.5 text-[13px] font-medium text-primary transition-colors hover:text-primary/80"
              >
                Подробнее
                <ChevronDown size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
