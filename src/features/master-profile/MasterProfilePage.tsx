'use client'

import { useEffect, useRef, useMemo, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { BookingSheet } from '@/components/shared/BookingSheet'
import { ReviewCard } from '@/components/shared/ReviewCard'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { ChevronLeft, MapPin, Clock, ShieldCheck, ChevronDown, Sparkles, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useViewerContext } from '@/hooks/useViewerContext'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { instagramUrl, tiktokUrl } from '@/lib/social'
import { useMasterProfilePageState } from '@/components/shared/MasterProfileView'

import { TrustBar } from './sections/TrustBar'
import { PortfolioStrip } from './sections/PortfolioStrip'
import { ServicesSection } from './sections/ServicesSection'
import { ReviewsSection } from './sections/ReviewsSection'
import { StickyBookingBar } from './sections/StickyBookingBar'
import { SimilarMasters } from './sections/SimilarMasters'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'

import type { MasterProfile, Review } from '@/types/api'

/* ── Helpers ───────────────────────────────────────────────────────── */

function trimSeconds(time: string): string {
  return time.replace(/:\d{2}$/, '')
}

function toSectionReview(r: Review) {
  return {
    id: r.id,
    rating: r.rating,
    text: r.text,
    clientName: r.clientName ?? 'Клиент',
    createdAt: r.createdAt,
    masterReply:
      r.masterReply && r.masterReplyAt
        ? { text: r.masterReply, createdAt: r.masterReplyAt }
        : undefined,
  }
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

function InstagramLogo({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
    </svg>
  )
}

function TikTokLogo({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 00-.79-.05A6.34 6.34 0 003.15 15.2a6.34 6.34 0 0010.86 4.48v-7.15a8.16 8.16 0 005.58 2.18v-3.45a4.85 4.85 0 01-1.99-2.58 4.83 4.83 0 01-1.37-1.99h3.36z" />
    </svg>
  )
}

const BADGE_LABELS: Record<string, string> = {
  experienced: 'Опытный мастер',
  top_rated: 'Топ рейтинг',
}

const DAY_SHORT: Record<string, string> = {
  MONDAY: 'Пн', TUESDAY: 'Вт', WEDNESDAY: 'Ср',
  THURSDAY: 'Чт', FRIDAY: 'Пт', SATURDAY: 'Сб', SUNDAY: 'Вс',
}
const DAY_ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const

function getTodayKey(): string {
  return new Date().toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()
}

/* ── Props ─────────────────────────────────────────────────────────── */

interface MasterProfilePageProps {
  readonly master: MasterProfile
  readonly reviews?: Review[]
  readonly masterId: string
  readonly source?: 'id' | 'vanity'
  readonly initialServiceId?: string
}

/* ── Component ─────────────────────────────────────────────────────── */

export function MasterProfilePage({
  master,
  reviews,
  masterId,
  source = 'id',
  initialServiceId,
}: MasterProfilePageProps) {
  const router = useRouter()
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const {
    bookingOpen, setBookingOpen,
    reviewsOpen, setReviewsOpen,
    showStickyBtn,
    bookBtnRef,
  } = useMasterProfilePageState(masterId)

  const { data: viewerCtx } = useViewerContext(masterId)

  /* ── Analytics ───────────────────────────────────────────────────── */
  const trackedRef = useRef(false)
  useEffect(() => {
    if (master && !trackedRef.current) {
      trackedRef.current = true
      track('master_profile_viewed', { masterId, masterName: master.displayName, city: master.city, slug: master.slug, source })
    }
  }, [master, masterId, source])

  /* ── Derived data ────────────────────────────────────────────────── */
  const previewReviews = useMemo(() => (reviews?.slice(0, 3) ?? []).map(toSectionReview), [reviews])
  const activeServices = useMemo(() => master.services.filter((s) => s.active), [master.services])

  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null)
  const [shakeServices, setShakeServices] = useState(false)
  const [bioExpanded, setBioExpanded] = useState(false)
  const servicesSectionRef = useRef<HTMLDivElement>(null)

  const selectedService = useMemo(() => activeServices.find(s => s.id === selectedServiceId), [activeServices, selectedServiceId])
  const minPrice = useMemo(() => activeServices.length === 0 ? undefined : Math.min(...activeServices.map(s => s.price)), [activeServices])
  const bookPrice = selectedService?.price ?? minPrice

  const rebookLabel =
    viewerCtx?.lastBookedServiceTitle && viewerCtx.canBookAgain
      ? `${viewerCtx.lastBookedServiceTitle} · Повторить`
      : undefined

  const scheduleMap = useMemo(() => new Map(master.schedule.map(s => [s.dayOfWeek, s])), [master.schedule])
  const todayKey = getTodayKey()

  const lastActiveLabel = master.lastActiveAt ? formatLastActive(master.lastActiveAt) : null
  const isOnline = lastActiveLabel === 'Онлайн'
  const visibleBadges = master.badges.filter(b => BADGE_LABELS[b])
  const specialty = activeServices[0]?.title
  const hasBio = master.bio && master.bio.length > 0

  /* ── Handlers ────────────────────────────────────────────────────── */
  const handleBack = () => { router.back() }

  const handleBook = useCallback(() => {
    if (selectedServiceId) { setBookingOpen(true); return }
    servicesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setShakeServices(true)
    setTimeout(() => setShakeServices(false), 600)
  }, [selectedServiceId, setBookingOpen])

  const handleSelectService = (serviceId: string) => {
    setSelectedServiceId(prev => prev === serviceId ? null : serviceId)
  }

  const handleShowAllReviews = () => { setReviewsOpen(true) }

  /* ── Render ──────────────────────────────────────────────────────── */

  return (
    <>
      <div className="min-h-screen bg-surface-base">

        {/* ═══ PHOTO GRID HERO ═══ */}
        {master.portfolio.length > 0 ? (
          <div className="relative mx-auto max-w-[1200px] px-5 pt-8 sm:px-8 lg:px-10">
            {/* Back button — outside content area, left edge */}
            <button
              onClick={handleBack}
              className="fixed z-20 flex h-10 w-10 items-center justify-center rounded-full border border-border-interactive bg-white/90 text-text-secondary shadow-sm backdrop-blur-sm transition-colors hover:bg-surface-tinted"
              style={{ top: 'calc(var(--topbar-h, 64px) + 2rem)', left: '1.5rem' }}
              aria-label="Назад"
            >
              <ChevronLeft size={20} />
            </button>
            {/* Grid — fixed height to prevent layout shift */}
            <div
              className="grid overflow-hidden rounded-2xl bg-surface-tinted lg:grid-cols-2 lg:gap-2"
              style={{ height: 480, aspectRatio: undefined }}
            >
              {/* Main photo */}
              <div className="relative h-full min-h-0 overflow-hidden bg-surface-tinted">
                <img
                  src={master.portfolio[0]?.url}
                  alt={master.displayName}
                  className="h-full w-full object-cover"
                  loading="eager"
                  fetchPriority="high"
                />
              </div>
              {/* Side grid 2x2 */}
              <div className="hidden grid-cols-2 grid-rows-2 gap-2 lg:grid">
                {master.portfolio.slice(1, 5).map((photo) => (
                  <div key={photo.id} className="relative overflow-hidden bg-surface-tinted">
                    <img
                      src={photo.url}
                      alt={master.displayName}
                      className="h-full w-full object-cover"
                      loading="eager"
                    />
                  </div>
                ))}
              </div>
            </div>
            {/* Mobile: horizontal scroll below */}
            {master.portfolio.length > 1 && (
              <div className="mt-2 lg:hidden">
                <PortfolioStrip photos={master.portfolio} masterName={master.displayName} masterId={masterId} />
              </div>
            )}
          </div>
        ) : (
          /* No portfolio — gradient placeholder collage */
          <div className="relative mx-auto max-w-[1200px] px-5 pt-8 sm:px-8 lg:px-10">
            <button
              onClick={handleBack}
              className="fixed z-20 flex h-10 w-10 items-center justify-center rounded-full border border-border-interactive bg-white/90 text-text-secondary shadow-sm backdrop-blur-sm transition-colors hover:bg-surface-tinted"
              style={{ top: 'calc(var(--topbar-h, 64px) + 2rem)', left: '1.5rem' }}
              aria-label="Назад"
            >
              <ChevronLeft size={20} />
            </button>
            <div
              className="grid overflow-hidden rounded-2xl lg:grid-cols-2 lg:gap-2"
              style={{ height: 380 }}
            >
              <div
                className="relative h-full"
                style={{ background: 'linear-gradient(135deg, var(--raw-violet) 0%, rgba(var(--raw-gold-rgb), 0.6) 100%)' }}
              >
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="opacity-60">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="m21 15-5-5L5 21" />
                  </svg>
                  <p className="mt-3 text-sm font-medium">Фото скоро появятся</p>
                </div>
              </div>
              <div className="hidden grid-cols-2 grid-rows-2 gap-2 lg:grid">
                {[
                  'linear-gradient(135deg, rgba(var(--raw-violet-rgb), 0.3), rgba(var(--raw-gold-rgb), 0.2))',
                  'linear-gradient(135deg, rgba(var(--raw-gold-rgb), 0.3), rgba(var(--raw-violet-rgb), 0.15))',
                  'linear-gradient(135deg, rgba(var(--raw-violet-rgb), 0.2), rgba(var(--raw-violet-rgb), 0.35))',
                  'linear-gradient(135deg, rgba(var(--raw-gold-rgb), 0.2), rgba(var(--raw-violet-rgb), 0.25))',
                ].map((bg, i) => (
                  <div key={i} style={{ background: bg }} />
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* Vacation banner */}
        {master.onVacation && (
          <div className="mx-auto mt-3 max-w-[1200px] px-5 sm:px-8 lg:px-10">
            <div className="rounded-xl bg-state-error/10 px-4 py-2.5 text-center text-[12px] font-bold text-state-error">
              Мастер в отпуске
            </div>
          </div>
        )}

        {/* ═══ TWO COLUMN LAYOUT ═══ */}
        <div className="mx-auto max-w-[1200px] px-5 pt-8 sm:px-8 lg:flex lg:gap-12 lg:px-10">

          {/* ── LEFT: MAIN CONTENT ── */}
          <div className="min-w-0 flex-1">

            {/* Profile info */}
            <div className="flex gap-5">
              <div className="relative shrink-0">
                {master.avatarUrl ? (
                  <img src={master.avatarUrl} alt={master.displayName} className="h-20 w-20 rounded-2xl object-cover shadow-md lg:h-24 lg:w-24" />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-surface-tinted text-2xl font-bold text-primary shadow-md lg:h-24 lg:w-24">
                    {initials(master.displayName)}
                  </div>
                )}
                {isOnline && <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-[2.5px] border-white bg-state-success" />}
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="font-display text-[24px] font-bold leading-tight text-foreground lg:text-[32px]">
                  {master.displayName}
                </h1>
                {specialty && <p className="mt-1 text-[14px] font-medium text-primary">{specialty}</p>}
                <p className="mt-1 text-[13px] text-text-secondary lg:text-[14px]">
                  {master.city}
                  {master.averageRating != null && master.reviewCount > 0 && (
                    <> · <span className="text-accent">★</span> {master.averageRating.toFixed(1)} ({master.reviewCount})</>
                  )}
                </p>
              </div>
            </div>

            {/* Meta row */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-text-secondary">
              {master.address && (
                <span className="flex items-center gap-1.5 font-medium">
                  <MapPin size={13} className="text-primary" />
                  {master.address}
                </span>
              )}
              {isOnline && (
                <span className="flex items-center gap-1.5 font-medium text-state-success">
                  <span className="h-2 w-2 rounded-full bg-state-success" />Онлайн
                </span>
              )}
              {lastActiveLabel && !isOnline && (
                <span className="flex items-center gap-1"><Clock size={12} />{lastActiveLabel}</span>
              )}
              {master.socialInstagram && (
                <a href={instagramUrl(master.socialInstagram)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-text-muted transition-colors hover:text-[#E4405F]">
                  <InstagramLogo size={14} /><span className="text-[12px]">@{master.socialInstagram}</span>
                </a>
              )}
              {master.socialTiktok && (
                <a href={tiktokUrl(master.socialTiktok)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-text-muted transition-colors hover:text-foreground">
                  <TikTokLogo size={14} /><span className="text-[12px]">@{master.socialTiktok}</span>
                </a>
              )}
            </div>

            {/* Action buttons */}
            <div className="mt-4 flex gap-2">
              <FavoriteButton masterId={masterId} masterName={master.displayName} size="md" source="profile" variant="labeled" />
              <button
                onClick={() => {
                  const url = window.location.href
                  const isMobile = 'ontouchstart' in window && window.innerWidth < 768
                  if (isMobile && navigator.share) {
                    navigator.share({ title: master.displayName, url })
                  } else {
                    navigator.clipboard.writeText(url)
                    toast.success('Ссылка скопирована')
                  }
                  track('profile_shared', { masterId })
                }}
                className="flex items-center gap-2 rounded-xl border border-border-interactive px-4 py-2 text-[13px] font-medium text-text-secondary transition-all hover:border-border-focus hover:text-foreground active:scale-[0.97]"
              >
                <Share2 size={15} />
                Поделиться
              </button>
            </div>

            {/* Trust bar */}
            <div className="mt-4">
              <TrustBar trust={master.trust} avgResponseMinutes={master.avgResponseMinutes} />
            </div>

            {/* Badges */}
            {visibleBadges.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {visibleBadges.map(badge => (
                  <span key={badge} className="inline-flex items-center gap-1 rounded-full bg-primary/8 px-2.5 py-1 text-[11px] font-semibold text-primary">
                    <Sparkles size={10} />{BADGE_LABELS[badge]}
                  </span>
                ))}
              </div>
            )}

            {/* Bio */}
            {hasBio && (
              <div className="mt-5 border-b border-border-rest pb-6">
                <p className={cn('text-[14px] leading-relaxed text-text-deep lg:text-[15px]', !bioExpanded && 'line-clamp-3')}>
                  {master.bio}
                </p>
                {master.bio!.length > 140 && !bioExpanded && (
                  <button onClick={() => setBioExpanded(true)} className="mt-1 flex items-center gap-0.5 text-[13px] font-medium text-primary">
                    Подробнее <ChevronDown size={14} />
                  </button>
                )}
              </div>
            )}

            {/* Rebook */}
            {rebookLabel && (
              <button
                onClick={() => { track('viewer_context_rebook_clicked', { masterId }); setBookingOpen(true) }}
                className="mt-4 w-full rounded-2xl border border-primary/15 bg-surface-tinted px-4 py-3 text-left text-[13px] font-medium text-primary transition-colors hover:bg-surface-tinted/80"
              >
                {rebookLabel}
              </button>
            )}

            {/* Mobile-only: Book button */}
            <div className="mt-6 pb-2 lg:hidden">
                <button
                  ref={(el) => { if (el && window.innerWidth < 1024) (bookBtnRef as React.MutableRefObject<HTMLButtonElement | null>).current = el }}
                  data-testid="master-profile-book-btn"
                  className={cn(
                    'w-full rounded-full py-3.5 text-[14px] font-bold text-white transition-all duration-300',
                    'bg-primary shadow-[0_4px_16px_rgba(var(--raw-violet-rgb),0.2)]',
                    'hover:scale-[1.02] active:scale-[0.98]',
                    'disabled:cursor-not-allowed disabled:opacity-50',
                  )}
                  onClick={handleBook}
                  disabled={activeServices.length === 0}
                >
                  {activeServices.length === 0 ? 'Нет доступных услуг'
                    : selectedService
                      ? `${selectedService.price.toLocaleString('ru-RU')} ₽ · Записаться`
                      : bookPrice ? `от ${bookPrice.toLocaleString('ru-RU')} ₽ · Записаться` : 'Записаться'}
                </button>
                <p className="mt-2 flex items-center justify-center gap-1.5 text-[12px] text-text-muted">
                  <ShieldCheck size={13} className="text-primary/60" />
                  {master.cancellationWindowHours === 0 ? 'Бесплатная отмена в любое время' : `Бесплатная отмена за ${master.cancellationWindowHours} ч`}
                </p>
            </div>

            {/* ═══ SERVICES ═══ */}
            <div className="mt-6 border-b border-border-rest pb-8">
              <div
                ref={servicesSectionRef}
                className={shakeServices ? 'animate-[shake_0.5s_ease-in-out]' : ''}
              >
                <ServicesSection
                  services={activeServices}
                  selectedServiceId={selectedServiceId}
                  onSelectService={handleSelectService}
                />
              </div>
            </div>

            {/* ═══ REVIEWS ═══ */}
            <div className="mt-8 border-b border-border-rest pb-8">
              <ReviewsSection
                averageRating={master.averageRating}
                reviewCount={master.reviewCount}
                reviews={previewReviews}
                onShowAll={handleShowAllReviews}
              />
            </div>

            {/* Mobile-only: Schedule */}
            <div className="mt-8 pb-4 lg:hidden">
              <h2 className="font-display mb-4 text-[20px] font-semibold text-foreground">Расписание</h2>
              <div className="rounded-2xl border border-border-rest bg-white overflow-hidden">
                {master.schedule.length === 0 ? (
                  <p className="p-4 text-[13px] text-text-muted">Не указано</p>
                ) : (
                  DAY_ORDER.map((day, i) => {
                    const entry = scheduleMap.get(day)
                    const isToday = day === todayKey
                    return (
                      <div key={day} className={cn(
                        'flex items-center justify-between px-4 py-2.5 text-[13px]',
                        isToday && entry && 'bg-primary/5 font-medium text-primary',
                        isToday && !entry && 'text-text-muted',
                        !isToday && entry && 'text-text-secondary',
                        !isToday && !entry && 'text-text-placeholder',
                        i > 0 && 'border-t border-border-rest',
                      )}>
                        <span>{DAY_SHORT[day]}</span>
                        {entry ? <span>{trimSeconds(entry.startTime)} – {trimSeconds(entry.endTime)}</span> : <span className="italic">Выходной</span>}
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          {/* ── RIGHT: SIDEBAR (desktop) ── */}
            <aside className="hidden w-[380px] shrink-0 lg:block">
              <div className="sticky top-6 space-y-4">

                {/* Booking card */}
                <div className="rounded-2xl border border-border-rest bg-white p-6 shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
                  {!selectedService && <p className="text-[13px] text-text-muted">от</p>}
                  <p className="text-[28px] font-bold text-foreground">
                    {selectedService
                      ? `${selectedService.price.toLocaleString('ru-RU')} ₽`
                      : bookPrice ? `${bookPrice.toLocaleString('ru-RU')} ₽` : '—'}
                  </p>
                  {selectedService && (
                    <p className="text-[13px] text-text-muted">{selectedService.title}</p>
                  )}
                  <button
                    ref={(el) => { if (el && window.innerWidth >= 1024) (bookBtnRef as React.MutableRefObject<HTMLButtonElement | null>).current = el }}
                    data-testid="master-profile-book-btn-desktop"
                    className={cn(
                      'mt-4 w-full rounded-2xl py-3.5 text-[15px] font-bold text-white transition-all duration-300',
                      'bg-primary shadow-[0_4px_16px_rgba(var(--raw-violet-rgb),0.25)]',
                      'hover:scale-[1.02] active:scale-[0.98]',
                      'disabled:cursor-not-allowed disabled:opacity-50',
                    )}
                    onClick={handleBook}
                    disabled={activeServices.length === 0}
                  >
                    Записаться
                  </button>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-[12px] text-text-muted">
                    <ShieldCheck size={13} className="text-primary/60" />
                    {master.cancellationWindowHours === 0 ? 'Бесплатная отмена в любое время' : `Бесплатная отмена за ${master.cancellationWindowHours} ч`}
                  </p>
                </div>

                {/* Schedule card */}
                <div className="rounded-2xl border border-border-rest bg-white p-5">
                  <h3 className="font-display text-[15px] font-semibold text-foreground">Расписание</h3>
                  <div className="mt-3 space-y-0.5">
                    {master.schedule.length === 0 ? (
                      <p className="text-[13px] text-text-muted">Не указано</p>
                    ) : (
                      DAY_ORDER.map(day => {
                        const entry = scheduleMap.get(day)
                        const isToday = day === todayKey
                        return (
                          <div key={day} className={cn(
                            'flex items-center justify-between rounded-lg px-3 py-2 text-[13px]',
                            isToday && entry && 'bg-primary/5 font-medium text-primary',
                            isToday && !entry && 'text-text-muted',
                            !isToday && entry && 'text-text-secondary',
                            !isToday && !entry && 'text-text-placeholder',
                          )}>
                            <span>{DAY_SHORT[day]}</span>
                            {entry ? <span>{trimSeconds(entry.startTime)} – {trimSeconds(entry.endTime)}</span> : <span className="italic">Выходной</span>}
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>

                {/* Social links card */}
                {(master.socialInstagram || master.socialTiktok) && (
                  <div className="rounded-2xl border border-border-rest bg-white p-5">
                    <h3 className="text-[13px] font-medium text-text-muted">Социальные сети</h3>
                    <div className="mt-3 flex gap-2">
                      {master.socialInstagram && (
                        <a href={instagramUrl(master.socialInstagram)} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-2 rounded-xl border border-border-rest px-4 py-2 text-[13px] text-text-deep transition-colors hover:border-[#E4405F]/30 hover:text-[#E4405F]">
                          <InstagramLogo size={16} /> Instagram
                        </a>
                      )}
                      {master.socialTiktok && (
                        <a href={tiktokUrl(master.socialTiktok)} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-2 rounded-xl border border-border-rest px-4 py-2 text-[13px] text-text-deep transition-colors hover:border-foreground/30 hover:text-foreground">
                          <TikTokLogo size={16} /> TikTok
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </aside>
        </div>

        {/* ═══ SIMILAR MASTERS ═══ */}
        <div className="mt-8">
          <ErrorBoundary fallback={null}>
            <SimilarMasters currentMasterId={masterId} city={master.city} />
          </ErrorBoundary>
        </div>

        <div className="h-24" />
      </div>

      {/* ═══ STICKY BOOKING BAR (mobile) ═══ */}
      <StickyBookingBar
        visible={showStickyBtn && !bookingOpen && activeServices.length > 0}
        minPrice={bookPrice}
        label={selectedService ? `${selectedService.title} · ${selectedService.price.toLocaleString('ru-RU')} ₽` : undefined}
        disabled={activeServices.length === 0}
        onBook={handleBook}
      />

      {/* ═══ ALL REVIEWS — Dialog / Sheet ═══ */}
      {isDesktop ? (
        <Dialog open={reviewsOpen} onOpenChange={setReviewsOpen}>
          <DialogContent className="max-h-[80vh] max-w-lg overflow-y-auto rounded-2xl border border-border-rest p-0">
            <DialogHeader className="px-6 pb-2 pt-6">
              <DialogTitle className="font-display text-lg">Отзывы ({reviews?.length ?? 0})</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 px-6 pb-6">
              {reviews?.map((r) => <ReviewCard key={r.id} review={r} />)}
            </div>
          </DialogContent>
        </Dialog>
      ) : (
        <Sheet open={reviewsOpen} onOpenChange={setReviewsOpen}>
          <SheetContent side="bottom" className="max-h-[85svh] overflow-y-auto rounded-t-3xl">
            <SheetHeader>
              <SheetTitle className="font-display text-lg">Отзывы ({reviews?.length ?? 0})</SheetTitle>
            </SheetHeader>
            <div className="space-y-3 px-4 pb-[calc(1rem+var(--sai-bottom))]">
              {reviews?.map((r) => <ReviewCard key={r.id} review={r} />)}
            </div>
          </SheetContent>
        </Sheet>
      )}

      {/* ═══ BOOKING SHEET ═══ */}
      {master && (
        <BookingSheet
          master={master}
          open={bookingOpen}
          onOpenChange={setBookingOpen}
          triggerRef={bookBtnRef}
          initialServiceId={selectedServiceId ?? initialServiceId}
        />
      )}
    </>
  )
}
