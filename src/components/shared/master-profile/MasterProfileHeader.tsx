'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useState } from 'react'
import Image from 'next/image'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'

import { TrustSignals } from '@/components/shared/TrustSignals'
import { InnVerifiedBadge } from '@/components/shared/InnVerifiedBadge'
import { Instagram, MapPin, Music2, ShieldCheck, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { instagramUrl, tiktokUrl } from '@/lib/social'
import type { MasterProfile, PortfolioPhoto } from '@/types/api'

/* ── Badge config ─────────────────────────────────────────────────── */

const BADGE_CONFIG: Record<string, { label: string }> = {
  experienced: { label: 'Опытный мастер' },
  top_rated: { label: 'Топ рейтинг' },
}

export function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

/* ── Props ────────────────────────────────────────────────────────── */

interface MasterProfileHeaderProps {
  displayName: string
  avatarUrl?: string
  city?: string
  bio?: string
  averageRating?: number
  reviewCount: number
  badges: string[]
  trust?: MasterProfile['trust']
  cancellationWindowHours: number
  socialInstagram?: string
  socialTiktok?: string
  rebookLabel?: string
  onRebookClick?: () => void
  /** First portfolio photo for hero background */
  portfolioPhotos?: PortfolioPhoto[]
  /** V41 — declared tax status (NPD/IP/OOO/NOT_SET). Drives ИНН badge. */
  taxStatus?: MasterProfile['taxStatus']
  /** V42 — true when ФНС confirmed the ИНН via async verification. */
  innVerified?: boolean
  /** V41 — masked ИНН ("7736**07543") for tooltip on the badge. */
  innMasked?: string
}

/* ── Component ────────────────────────────────────────────────────── */

export function MasterProfileHeader({
  displayName,
  avatarUrl,
  city,
  bio,
  averageRating,
  reviewCount,
  badges,
  trust,
  cancellationWindowHours,
  socialInstagram,
  socialTiktok,
  rebookLabel,
  onRebookClick,
  portfolioPhotos,
  taxStatus,
  innVerified,
  innMasked,
}: MasterProfileHeaderProps) {
  const [bioExpanded, setBioExpanded] = useState(false)
  const heroPhoto = portfolioPhotos?.[0]?.url
  const hasBio = bio && bio.length > 0

  return (
    <div>
      {/* ═══ HERO ZONE ═══════════════════════════════════════════════ */}
      <div className="relative h-64 overflow-hidden sm:h-72 lg:h-80">
        {/* Background: portfolio photo or gradient */}
        {heroPhoto ? (
          <Image
            src={heroPhoto}
            alt={displayName}
            fill
            sizes="100vw"
            priority
            className="object-cover"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `
                linear-gradient(135deg, var(--raw-violet) 0%, var(--raw-gold) 100%)
              `,
            }}
          />
        )}

        {/* Dark gradient overlay — bottom half for text contrast */}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(
              to bottom,
              transparent 30%,
              rgba(var(--raw-dark-rgb), 0.15) 55%,
              rgba(var(--raw-dark-rgb), 0.65) 100%
            )`,
          }}
        />

        {/* Hero bottom content — name + rating over image */}
        <div className="absolute inset-x-0 bottom-0 px-5 pb-14 sm:px-8 sm:pb-16">
          <h1
            data-testid="master-profile-name"
            className="font-display text-2xl font-semibold text-white drop-shadow-sm sm:text-3xl"
          >
            {displayName}
          </h1>

          {averageRating != null && reviewCount > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur-md">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="var(--raw-gold)" className="shrink-0">
                  <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
                </svg>
                <span className="text-sm font-bold text-white">{averageRating.toFixed(1)}</span>
                <span className="text-xs text-white/70">({reviewCount})</span>
              </div>

              {city && (
                <div className="flex items-center gap-1 text-sm text-white/80">
                  <MapPin size={13} className="shrink-0" />
                  <span>{city}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ═══ PROFILE INFO — overlaps hero ════════════════════════════ */}
      <div className="relative -mt-8 px-5 sm:px-8">
        {/* Avatar — breaks the hero/content boundary */}
        <div className="flex items-end gap-4">
          <Avatar className="h-20 w-20 shrink-0 border-[3px] border-white shadow-lg sm:h-24 sm:w-24">
            <AvatarImage src={avatarUrl} alt={displayName} />
            <AvatarFallback className="bg-surface-tinted text-primary text-2xl font-bold">
              {initials(displayName)}
            </AvatarFallback>
          </Avatar>

          {/* Quick info beside avatar */}
          <div className="flex flex-1 flex-wrap items-center gap-2 pb-1">
            {badges?.map((badge) => {
              const cfg = BADGE_CONFIG[badge]
              if (!cfg) return null
              return (
                <Badge key={badge} data-testid={`badge-${badge}`} variant="accent">
                  {cfg.label}
                </Badge>
              )
            })}
          </div>
        </div>

        {/* ── Bio ─────────────────────────────────────────────────── */}
        {hasBio && (
          <div className="mt-4">
            <p
              className={cn(
                'text-sm leading-relaxed text-text-deep',
                !bioExpanded && 'line-clamp-2',
              )}
            >
              {bio}
            </p>
            {bio.length > 120 && !bioExpanded && (
              <button
                onClick={() => setBioExpanded(true)}
                className="mt-1 flex items-center gap-0.5 text-sm font-medium text-primary transition-colors hover:text-primary/80"
              >
                Ещё
                <ChevronDown size={14} />
              </button>
            )}
          </div>
        )}

        {/* ── Social links ────────────────────────────────────────── */}
        {(socialInstagram || socialTiktok) && (
          <div className="mt-3 flex items-center gap-2">
            {socialInstagram && (
              <a
                href={instagramUrl(socialInstagram)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border-interactive bg-white text-text-secondary transition-colors hover:border-border-focus hover:text-primary"
              >
                <Instagram size={16} />
              </a>
            )}
            {socialTiktok && (
              <a
                href={tiktokUrl(socialTiktok)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border-interactive bg-white text-text-secondary transition-colors hover:border-border-focus hover:text-primary"
              >
                <Music2 size={16} />
              </a>
            )}
          </div>
        )}

        {/* ── Trust signals + ИНН badge ─────────────────────────────── */}
        {(trust || innVerified) && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {trust && <TrustSignals trust={trust} />}
            <InnVerifiedBadge
              taxStatus={taxStatus}
              innVerified={innVerified}
              innMasked={innMasked}
            />
          </div>
        )}

        {/* ── Cancellation policy callout ──────────────────────────── */}
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-surface-tinted px-4 py-3">
          <ShieldCheck size={16} className="shrink-0 text-primary" />
          <span className="text-sm font-medium text-text-deep">
            {cancellationWindowHours === 0
              ? 'Бесплатная отмена в любое время'
              : `Бесплатная отмена за ${cancellationWindowHours} ч`}
          </span>
        </div>

        {/* ── Rebook link ─────────────────────────────────────────── */}
        {rebookLabel && onRebookClick && (
          <button
            data-testid="viewer-rebook-link"
            onClick={onRebookClick}
            className="mt-3 text-sm font-medium text-primary hover:underline"
          >
            {rebookLabel}
          </button>
        )}
      </div>
    </div>
  )
}
