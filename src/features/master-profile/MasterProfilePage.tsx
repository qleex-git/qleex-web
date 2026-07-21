'use client'

// F101: migrated to `next/image` (prod hosts in next.config.ts remotePatterns).

import { useEffect, useRef, useMemo, useState, useCallback } from 'react'
import Image from 'next/image'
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
import { ChevronLeft, MapPin, Clock, ShieldCheck, ChevronDown, Sparkles, Share2, Navigation2 } from 'lucide-react'
import { toast } from 'sonner'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useViewerContext } from '@/hooks/useViewerContext'
import { track } from '@/lib/analytics'
import { cn } from '@/lib/utils'
import { instagramUrl, tiktokUrl } from '@/lib/social'
import { LocationCard } from '@/components/location/LocationCard'
import { locationFromMaster } from '@/lib/location/from-master'
import { masterFullAddress } from '@/lib/location/master-address'
import { readinessForLocation } from '@/lib/location/arrival-readiness'
import { useMasterProfilePageState } from '@/components/shared/MasterProfileView'
import { isContextualHeaderEnabled } from '@/lib/contextual-header-enabled'
import { freeCancellationLabel } from '@/lib/cancellation-policy'
import {
  useMasterProfileData,
  DAY_SHORT,
  DAY_ORDER,
  trimSeconds,
  initials,
  BADGE_LABELS,
} from '@/hooks/useMasterProfileData'

import { TrustBar } from './sections/TrustBar'
import { PortfolioStrip } from './sections/PortfolioStrip'
import { ServicesSection } from './sections/ServicesSection'
import { ProfileWaitlistCta } from './sections/ProfileWaitlistCta'
import { ReviewsSection } from './sections/ReviewsSection'
import { StickyBookingBar } from './sections/StickyBookingBar'
import { SimilarMasters } from './sections/SimilarMasters'
import { ProfileSidebar } from './sections/ProfileSidebar'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { InstagramLogo, TikTokLogo } from './icons/SocialLogos'

import type { MasterProfile, Review } from '@/types/api'

/* ── Social Icons ─────────────────────────────────────────────────── */

// Phase C4.4 — InstagramLogo + TikTokLogo moved to icons/SocialLogos.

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
  // When the mobile contextual header is on, IT owns the back affordance below
  // md — so hide this page's own floating back button there to avoid a duplicate
  // (it still shows ≥md, where TopBar has no per-page back).
  const ownBackClass = isContextualHeaderEnabled() ? 'hidden md:flex' : ''

  const {
    bookingOpen, setBookingOpen,
    reviewsOpen, setReviewsOpen,
    showStickyBtn,
    bookBtnRef,
  } = useMasterProfilePageState(masterId)

  const { data: viewerCtx } = useViewerContext(masterId)

  /* ── Derived data (extracted hook) ──────────────────────────────── */
  const {
    previewReviews,
    activeServices,
    scheduleMap,
    todayKey,
    lastActiveLabel,
    isOnline,
    visibleBadges,
    specialty,
    hasBio,
  } = useMasterProfileData(master, reviews)

  /* ── Analytics ───────────────────────────────────────────────────── */
  const trackedRef = useRef(false)
  useEffect(() => {
    if (master && !trackedRef.current) {
      trackedRef.current = true
      track('master_profile_viewed', { masterId, slug: master.slug, source })
    }
  }, [master, masterId, source])

  /* ── Local state ─────────────────────────────────────────────────── */
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null)
  const [shakeServices, setShakeServices] = useState(false)
  const [bioExpanded, setBioExpanded] = useState(false)
  const servicesSectionRef = useRef<HTMLDivElement>(null)

  // Canonical full address («г. {city}, {address}») — single source of truth
  // shared by the header meta row and the LocationCard / Copy button.
  const fullAddress = useMemo(() => masterFullAddress(master), [master])

  const selectedService = useMemo(() => activeServices.find(s => s.id === selectedServiceId), [activeServices, selectedServiceId])
  const minPrice = useMemo(() => activeServices.length === 0 ? undefined : Math.min(...activeServices.map(s => s.price)), [activeServices])
  const bookPrice = selectedService?.price ?? minPrice

  const rebookLabel =
    viewerCtx?.lastBookedServiceTitle && viewerCtx.canBookAgain
      ? `${viewerCtx.lastBookedServiceTitle} · Повторить`
      : undefined

  /* ── Handlers ────────────────────────────────────────────────────── */
  const handleBack = () => { router.back() }

  // "Pick a service first" affordance — scroll the services section into view and shake it.
  // Extracted so the waitlist CTA reuses the exact same nudge as «Записаться» instead of
  // growing a second, divergent service picker.
  const promptServiceSelection = useCallback(() => {
    servicesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setShakeServices(true)
    setTimeout(() => setShakeServices(false), 600)
  }, [])

  const handleBook = useCallback(() => {
    if (selectedServiceId) { setBookingOpen(true); return }
    promptServiceSelection()
  }, [selectedServiceId, setBookingOpen, promptServiceSelection])

  const handleSelectService = (serviceId: string) => {
    setSelectedServiceId(prev => prev === serviceId ? null : serviceId)
  }

  // Per-service «Записаться» (audit #5): one tap books THAT service — preselect
  // it and open the sheet, which skips the service-picker step (initialServiceId
  // flows into useBookingFlow, landing the user straight on the date step).
  const handleBookService = useCallback((serviceId: string) => {
    setSelectedServiceId(serviceId)
    setBookingOpen(true)
  }, [setBookingOpen])

  const handleShowAllReviews = () => { setReviewsOpen(true) }

  /* ── Schedule renderer (shared by mobile + desktop) ─────────────── */
  const renderScheduleRows = (variant: 'mobile' | 'desktop') =>
    master.schedule.length === 0 ? (
      <p className={variant === 'mobile' ? 'p-4 text-sm text-text-muted' : 'text-sm text-text-muted'}>Не указано</p>
    ) : (
      DAY_ORDER.map((day, i) => {
        const entry = scheduleMap.get(day)
        const isToday = day === todayKey
        return (
          <div key={day} className={cn(
            'flex items-center justify-between text-sm',
            variant === 'mobile'
              ? cn('px-4 py-2.5', i > 0 && 'border-t border-border-rest')
              : 'rounded-lg px-3 py-2',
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
    )

  /* ── Render ──────────────────────────────────────────────────────── */

  return (
    <>
      <div className="min-h-dvh bg-surface-base">

        {/* Back — static, in normal document flow so it scrolls away with the
            hero instead of floating over the page (prev. position:fixed felt
            like it "rode the scroll"). Hidden <md when the contextual header
            owns the back affordance (ownBackClass). */}
        <div className={cn("mx-auto max-w-[1200px] px-5 pt-4 sm:px-8 lg:px-10", ownBackClass || 'flex')}>
          <button
            onClick={handleBack}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-border-interactive bg-card text-text-secondary shadow-sm transition-colors hover:bg-surface-tinted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label="Назад"
          >
            <ChevronLeft size={20} />
          </button>
        </div>

        {/* ═══ PHOTO GRID HERO ═══ */}
        {master.portfolio.length > 0 ? (
          <div className="relative mx-auto max-w-[1200px] px-5 pt-3 sm:px-8 lg:px-10">
            {master.portfolio.length === 1 ? (
              // Single photo → full-bleed hero (a half-empty 2-col grid looks unfinished).
              <div className="relative overflow-hidden rounded-2xl bg-surface-tinted" style={{ height: 480 }}>
                <Image
                  src={master.portfolio[0]!.url}
                  alt={master.displayName}
                  fill
                  sizes="(min-width: 1024px) 1160px, 100vw"
                  priority
                  className="object-cover"
                />
              </div>
            ) : (
              <div
                className="grid overflow-hidden rounded-2xl bg-surface-tinted lg:grid-cols-2 lg:gap-2"
                style={{ height: 480 }}
              >
                <div className="relative h-full min-h-0 overflow-hidden bg-surface-tinted">
                  <Image
                    src={master.portfolio[0]!.url}
                    alt={master.displayName}
                    fill
                    sizes="(min-width: 1024px) 600px, 100vw"
                    priority
                    className="object-cover"
                  />
                </div>
                {/* Right column adapts to how many photos remain so there are NO
                    empty tiles: 1→full, 2→stacked, 3→stacked, 4+→2×2 mosaic. */}
                <div
                  className={cn(
                    'hidden gap-2 lg:grid',
                    (() => {
                      const remaining = Math.min(master.portfolio.length - 1, 4)
                      if (remaining >= 4) return 'grid-cols-2 grid-rows-2'
                      if (remaining === 3) return 'grid-cols-1 grid-rows-3'
                      if (remaining === 2) return 'grid-cols-1 grid-rows-2'
                      return 'grid-cols-1 grid-rows-1'
                    })(),
                  )}
                >
                  {master.portfolio.slice(1, 5).map((photo) => (
                    <div key={photo.id} className="relative overflow-hidden bg-surface-tinted">
                      <Image src={photo.url} alt={master.displayName} fill sizes="(min-width: 1024px) 300px, 50vw" className="object-cover" />
                    </div>
                  ))}
                </div>
              </div>
            )}
            {master.portfolio.length > 1 && (
              <div className="mt-2 lg:hidden">
                <PortfolioStrip photos={master.portfolio} masterName={master.displayName} masterId={masterId} />
              </div>
            )}
          </div>
        ) : (
          <div className="relative mx-auto max-w-[1200px] px-5 pt-3 sm:px-8 lg:px-10">
            <div className="grid overflow-hidden rounded-2xl lg:grid-cols-2 lg:gap-2" style={{ height: 380 }}>
              <div className="relative h-full" style={{ background: 'linear-gradient(135deg, var(--q-primary) 0%, color-mix(in srgb, var(--q-accent) 60%, transparent) 100%)' }}>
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
                  'linear-gradient(135deg, color-mix(in srgb, var(--q-primary) 30%, transparent), color-mix(in srgb, var(--q-accent) 20%, transparent))',
                  'linear-gradient(135deg, color-mix(in srgb, var(--q-accent) 30%, transparent), color-mix(in srgb, var(--q-primary) 15%, transparent))',
                  'linear-gradient(135deg, color-mix(in srgb, var(--q-primary) 20%, transparent), color-mix(in srgb, var(--q-primary) 35%, transparent))',
                  'linear-gradient(135deg, color-mix(in srgb, var(--q-accent) 20%, transparent), color-mix(in srgb, var(--q-primary) 25%, transparent))',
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
            <div className="rounded-xl bg-state-error/10 px-4 py-2.5 text-center text-xs font-bold text-state-error">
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
                  <Image src={master.avatarUrl} alt={master.displayName} width={96} height={96} sizes="(min-width: 1024px) 96px, 80px" className="h-20 w-20 rounded-2xl object-cover shadow-md lg:h-24 lg:w-24" />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-surface-tinted text-2xl font-bold text-primary shadow-md lg:h-24 lg:w-24">
                    {initials(master.displayName)}
                  </div>
                )}
                {isOnline && <span className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-[2.5px] border-white bg-state-success" />}
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="font-display text-2xl font-bold leading-tight text-foreground lg:text-3xl">
                  {master.displayName}
                </h1>
                {specialty && <p className="mt-1 text-sm font-medium text-primary">{specialty}</p>}
                {/* City lives in the full address below (single source of truth),
                    so this line carries only the rating. */}
                {master.averageRating != null && master.reviewCount > 0 && (
                  <p className="mt-1 text-sm text-text-secondary lg:text-sm">
                    <span className="text-accent">★</span> {master.averageRating.toFixed(1)} ({master.reviewCount})
                  </p>
                )}
              </div>
            </div>

            {/* Meta row */}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-text-secondary empty:hidden empty:mt-0">
              {fullAddress ? (
                <span className="flex items-center gap-1.5 font-medium">
                  <MapPin size={13} className="text-primary" />
                  {fullAddress}
                </span>
              ) : master.city ? (
                <span className="flex items-center gap-1.5 font-medium">
                  <MapPin size={13} className="text-primary" />
                  г. {master.city}
                </span>
              ) : null}
              {master.serviceRadiusKm ? (
                <span className="flex items-center gap-1.5 font-medium text-primary">
                  <Navigation2 size={13} />Выезжаю в радиусе {master.serviceRadiusKm} км
                </span>
              ) : null}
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
                  <InstagramLogo size={14} /><span className="text-xs">@{master.socialInstagram}</span>
                </a>
              )}
              {master.socialTiktok && (
                <a href={tiktokUrl(master.socialTiktok)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-text-muted transition-colors hover:text-foreground">
                  <TikTokLogo size={14} /><span className="text-xs">@{master.socialTiktok}</span>
                </a>
              )}
            </div>

            {/* Location card (mobile only — desktop has it in sidebar) */}
            {(() => {
              const loc = locationFromMaster(master)
              return loc ? (
                <div className="mt-4 lg:hidden">
                  <LocationCard
                    location={loc}
                    context="master_profile_public"
                    entityType="master"
                    entityId={master.id}
                    arrivalReadiness={readinessForLocation(loc, false)}
                  />
                </div>
              ) : null
            })()}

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
                className="flex items-center gap-2 rounded-xl border border-border-interactive px-4 py-2 text-sm font-medium text-text-secondary transition-all hover:border-border-focus hover:text-foreground active:scale-[0.97]"
              >
                <Share2 size={15} />
                Поделиться
              </button>
            </div>

            {/* Trust bar */}
            <div className="mt-4">
              <TrustBar trust={master.trust} avgResponseMinutes={master.avgResponseMinutes} chatResponseMinutes={master.chatResponseMinutes} />
            </div>

            {/* Badges */}
            {visibleBadges.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {visibleBadges.map(badge => (
                  <span key={badge} className="inline-flex items-center gap-1 rounded-full bg-primary/8 px-2.5 py-1 text-xs font-semibold text-primary">
                    <Sparkles size={10} />{BADGE_LABELS[badge]}
                  </span>
                ))}
              </div>
            )}

            {/* Bio */}
            {hasBio && (
              <div className="mt-5 border-b border-border-rest pb-6">
                <p className={cn('text-sm leading-relaxed text-text-deep lg:text-base', !bioExpanded && 'line-clamp-3')}>
                  {master.bio}
                </p>
                {master.bio!.length > 140 && !bioExpanded && (
                  <button onClick={() => setBioExpanded(true)} className="mt-1 flex items-center gap-0.5 text-sm font-medium text-primary">
                    Подробнее <ChevronDown size={14} />
                  </button>
                )}
              </div>
            )}

            {/* Rebook */}
            {rebookLabel && (
              <button
                onClick={() => {
                  track('viewer_context_rebook_clicked', { masterId })
                  // Preselect the previously-booked service so the sheet opens on
                  // the date step. Without this the flow starts at 'service', which
                  // BookingSheet doesn't render → a blank sheet.
                  if (viewerCtx?.lastBookedServiceId) setSelectedServiceId(viewerCtx.lastBookedServiceId)
                  setBookingOpen(true)
                }}
                className="mt-4 w-full rounded-2xl border border-primary/15 bg-surface-tinted px-4 py-3 text-left text-sm font-medium text-primary transition-colors hover:bg-surface-tinted/80"
              >
                {rebookLabel}
              </button>
            )}

            {/* Mobile-only: Book button */}
            <div className="mt-6 pb-2 lg:hidden">
                <button
                  // Share one ref between mobile/desktop buttons: only the visible one writes.
                  // eslint-disable-next-line react-hooks/immutability -- intentional shared ref, non-active viewport skips write
                  ref={(el) => { if (el && window.innerWidth < 1024) (bookBtnRef as React.MutableRefObject<HTMLButtonElement | null>).current = el }}
                  data-testid="master-profile-book-btn"
                  className={cn(
                    'w-full rounded-full py-3.5 text-sm font-bold text-white transition-all duration-300',
                    'bg-primary shadow-[var(--shadow-brand-md)]',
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
                <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-text-muted">
                  <ShieldCheck size={13} className="text-primary/60" />
                  {freeCancellationLabel(master.cancellationWindowHours)}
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
                  onBookService={handleBookService}
                  portfolio={master.portfolio}
                />
              </div>

              {/* Waitlist — demand signal for a fully-booked master. Uses the SAME
                  selectedServiceId as «Записаться» (serviceId is NOT NULL backend-side),
                  and renders for anonymous visitors too (late-auth on tap). */}
              <ProfileWaitlistCta
                masterId={masterId}
                masterDisplayName={master.displayName}
                services={activeServices}
                selectedServiceId={selectedServiceId}
                onNeedService={promptServiceSelection}
              />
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
              <h2 className="font-display mb-4 text-xl font-semibold text-foreground">Расписание</h2>
              <div className="rounded-2xl border border-border-rest bg-card overflow-hidden">
                {renderScheduleRows('mobile')}
              </div>
            </div>
          </div>

          {/* ── RIGHT: SIDEBAR (desktop) ── */}
          <ProfileSidebar
            master={master}
            activeServices={activeServices}
            selectedService={selectedService}
            bookPrice={bookPrice}
            bookBtnRef={bookBtnRef}
            onBook={handleBook}
            renderScheduleRows={() => renderScheduleRows('desktop')}
          />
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
          <DialogContent className="max-h-[80svh] max-w-lg overflow-y-auto rounded-2xl border border-border-rest p-0">
            <DialogHeader className="px-6 pb-2 pt-6">
              <DialogTitle className="font-display text-lg">{master.reviewCount > (reviews?.length ?? 0) ? `Отзывы — показаны последние ${reviews?.length ?? 0} из ${master.reviewCount}` : `Отзывы (${reviews?.length ?? 0})`}</DialogTitle>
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
              <SheetTitle className="font-display text-lg">{master.reviewCount > (reviews?.length ?? 0) ? `Отзывы — показаны последние ${reviews?.length ?? 0} из ${master.reviewCount}` : `Отзывы (${reviews?.length ?? 0})`}</SheetTitle>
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
