'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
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
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { track } from '@/lib/analytics'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { ReportButton } from '@/components/shared/ReportButton'
import { useViewerContext } from '@/hooks/useViewerContext'
import { useToday } from '@/hooks/useToday'
import { MasterProfileHeader } from '@/components/shared/master-profile/MasterProfileHeader'
import { MasterServicesList } from '@/components/shared/master-profile/MasterServicesList'
import { MasterPortfolioGallery } from '@/components/shared/master-profile/MasterPortfolioGallery'
import { MasterReviewsPreview } from '@/components/shared/master-profile/MasterReviewsPreview'
import type { MasterProfile, Review } from '@/types/api'

export { initials } from '@/components/shared/master-profile/MasterProfileHeader'

export const DAY_NAMES: Record<string, string> = {
  MONDAY: 'Понедельник',
  TUESDAY: 'Вторник',
  WEDNESDAY: 'Среда',
  THURSDAY: 'Четверг',
  FRIDAY: 'Пятница',
  SATURDAY: 'Суббота',
  SUNDAY: 'Воскресенье',
}

interface MasterProfileViewProps {
  master: MasterProfile
  reviews?: Review[]
  masterId: string
  source?: 'id' | 'vanity'
  initialServiceId?: string
}

export function useMasterProfilePageState(masterId: string) {
  const [bookingOpen, setBookingOpen] = useState(false)
  const [reviewsOpen, setReviewsOpen] = useState(false)
  const [showStickyBtn, setShowStickyBtn] = useState(false)
  const [activeTab, setActiveTab] = useState('services')
  const bookBtnRef = useRef<HTMLButtonElement>(null)
  const trackedStickyRef = useRef(false)

  useEffect(() => {
    const el = bookBtnRef.current
    if (!el) return
    const io = new IntersectionObserver(
      // Wave 11a — IntersectionObserver fires with one entry per target.
      ([entry]) => {
        if (!entry!.isIntersecting && !bookingOpen) {
          setShowStickyBtn(true)
          if (!trackedStickyRef.current) {
            trackedStickyRef.current = true
          }
        } else {
          setShowStickyBtn(false)
        }
      },
      { threshold: [0] }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [bookingOpen, masterId])

  return {
    bookingOpen, setBookingOpen,
    reviewsOpen, setReviewsOpen,
    showStickyBtn,
    activeTab, setActiveTab,
    bookBtnRef,
  }
}

export function MasterProfileView({ master, reviews, masterId, source = 'id', initialServiceId }: MasterProfileViewProps) {
  const {
    bookingOpen, setBookingOpen,
    reviewsOpen, setReviewsOpen,
    showStickyBtn,
    activeTab, setActiveTab,
    bookBtnRef,
  } = useMasterProfilePageState(masterId)
  const isDesktop = useMediaQuery('(min-width: 768px)')

  // Service preselected for the booking sheet — defaults to the page's
  // initialServiceId, overridden when a shoppable portfolio chip is tapped.
  const [bookingServiceId, setBookingServiceId] = useState<string | undefined>(initialServiceId)
  const handleBookService = (serviceId: string) => {
    setBookingServiceId(serviceId)
    setBookingOpen(true)
  }

  const { data: viewerCtx } = useViewerContext(masterId)
  const trackedRef = useRef(false)

  // F99: SSR-safe weekday for the schedule "today" highlight. `useToday`
  // returns null on the first render so server and client markup agree.
  const today = useToday()
  const todayDayOfWeek = useMemo(
    () => today?.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase() ?? null,
    [today],
  )

  useEffect(() => {
    if (master && !trackedRef.current) {
      trackedRef.current = true
      track('master_profile_viewed', {
        masterId,
        masterName: master.displayName,
        city: master.city,
        slug: master.slug,
        source,
      })
    }
  }, [master, masterId, source])

  const previewReviews = useMemo(() => reviews?.slice(0, 3) ?? [], [reviews])
  const activeServices = master.services.filter((s) => s.active)

  const minPrice = activeServices.length > 0
    ? Math.min(...activeServices.map(s => s.price))
    : null

  const tabs = [
    { value: 'services', label: 'Услуги' },
    ...(master.portfolio.length > 0 ? [{ value: 'portfolio', label: 'Портфолио' }] : []),
    { value: 'reviews', label: `Отзывы${reviews && reviews.length > 0 ? ` (${reviews.length})` : ''}` },
    { value: 'schedule', label: 'Расписание' },
  ]

  const rebookLabel = viewerCtx?.lastBookedServiceTitle && viewerCtx.canBookAgain
    ? `Последняя услуга: ${viewerCtx.lastBookedServiceTitle} · Повторить`
    : undefined

  return (
    <>
      <div className="min-h-dvh bg-surface-base">
        {/* ═══ FLOATING NAV — glass overlays on hero ═══ */}
        <div className="fixed left-0 right-0 top-0 z-40 flex items-center justify-between px-4 pt-[calc(0.75rem+var(--sai-top))]">
          <Link
            href="/masters"
            aria-label="Назад"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-md transition-colors hover:bg-white/25"
          >
            <ChevronLeft size={18} />
          </Link>
          <FavoriteButton masterId={masterId} size="md" source="profile" />
          <ReportButton targetType="MASTER" contextId={masterId} />
        </div>

        {/* ═══ HERO HEADER ═══ */}
        <MasterProfileHeader
          displayName={master.displayName}
          avatarUrl={master.avatarUrl}
          city={master.city}
          bio={master.bio}
          averageRating={master.averageRating}
          reviewCount={master.reviewCount}
          badges={master.badges}
          trust={master.trust}
          cancellationWindowHours={master.cancellationWindowHours}
          socialInstagram={master.socialInstagram}
          socialTiktok={master.socialTiktok}
          rebookLabel={rebookLabel}
          onRebookClick={rebookLabel ? () => {
            track('viewer_context_rebook_clicked', { masterId })
            setBookingOpen(true)
          } : undefined}
          portfolioPhotos={master.portfolio}
          taxStatus={master.taxStatus}
          innVerified={master.innVerified}
          innMasked={master.innMasked}
        />

        {/* ═══ INLINE BOOK BUTTON (tracks visibility for sticky CTA) ═══ */}
        <div className="px-5 pb-2 pt-6 sm:px-8">
          <button
            ref={bookBtnRef}
            data-testid="master-profile-book-btn"
            className="w-full rounded-full bg-foreground py-3.5 text-sm font-bold text-background shadow-md transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => setBookingOpen(true)}
            disabled={activeServices.length === 0}
          >
            {activeServices.length === 0
              ? 'Нет доступных услуг'
              : minPrice
                ? `от ${minPrice.toLocaleString('ru-RU')} ₽ · Записаться`
                : 'Записаться'}
          </button>
        </div>

        {/* ═══ PILL TABS — sticky on scroll, below TopBar+banner stack ═══ */}
        <div
          className="sticky z-30 border-b border-border-rest bg-surface-base/95 px-5 py-3 backdrop-blur-md sm:px-8"
          style={{ top: 'calc(var(--topbar-h) + var(--banner-stack-h, 0px))' }}
        >
          <div className="flex gap-1.5 overflow-x-auto scrollbar-none">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                data-testid={tab.value === 'services' ? 'master-profile-services-tab' : undefined}
                onClick={() => setActiveTab(tab.value)}
                className={cn(
                  'shrink-0 rounded-full px-5 py-2 text-sm font-medium transition-all whitespace-nowrap',
                  activeTab === tab.value
                    ? 'bg-foreground text-background'
                    : 'text-text-secondary hover:bg-surface-tinted'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* ═══ TAB CONTENT ═══ */}
        <div className="px-5 py-6 sm:px-8 sm:py-8">
          {/* Services */}
          {activeTab === 'services' && (
            <MasterServicesList services={activeServices} />
          )}

          {/* Portfolio */}
          {activeTab === 'portfolio' && master.portfolio.length > 0 && (
            <MasterPortfolioGallery
              photos={master.portfolio}
              masterName={master.displayName}
              masterId={masterId}
              onBookService={handleBookService}
            />
          )}

          {/* Reviews */}
          {activeTab === 'reviews' && (
            <div>
              {/* Average rating summary */}
              {master.averageRating != null && master.reviewCount > 0 && (
                <div className="mb-6 flex items-center gap-4 rounded-2xl border border-border-rest bg-card p-5">
                  <span className="font-display text-4xl font-bold text-foreground">
                    {master.averageRating.toFixed(1)}
                  </span>
                  <div>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <svg key={i} width="16" height="16" viewBox="0 0 16 16" className="shrink-0">
                          <path
                            d="M8 1.5l1.8 3.7 4.1.6-3 2.9.7 4.1L8 10.8l-3.6 2 .7-4.1-3-2.9 4.1-.6L8 1.5z"
                            fill={i < Math.round(master.averageRating ?? 0) ? 'var(--raw-gold)' : 'var(--raw-violet-muted)'}
                          />
                        </svg>
                      ))}
                    </div>
                    <p className="mt-1 text-sm text-text-muted">
                      {master.reviewCount} {master.reviewCount === 1 ? 'отзыв' : master.reviewCount < 5 ? 'отзыва' : 'отзывов'}
                    </p>
                  </div>
                </div>
              )}

              <MasterReviewsPreview
                reviews={previewReviews}
                totalCount={reviews?.length ?? 0}
                onShowAll={() => setReviewsOpen(true)}
              />
            </div>
          )}

          {/* Schedule */}
          {activeTab === 'schedule' && (
            <div className="space-y-2">
              {master.schedule.length === 0 ? (
                <p className="py-12 text-center text-text-muted">Расписание не указано</p>
              ) : (
                master.schedule.map((s) => {
                  const isToday = todayDayOfWeek === s.dayOfWeek
                  return (
                    <div
                      key={s.dayOfWeek}
                      className={cn(
                        'flex items-center justify-between rounded-2xl border px-5 py-3.5',
                        isToday
                          ? 'border-primary/20 bg-surface-tinted'
                          : 'border-border-rest bg-card'
                      )}
                    >
                      <span className={cn(
                        'text-sm font-medium',
                        isToday ? 'text-primary' : 'text-foreground'
                      )}>
                        {DAY_NAMES[s.dayOfWeek] ?? s.dayOfWeek}
                        {isToday && <span className="ml-2 text-xs text-text-muted">сегодня</span>}
                      </span>
                      <span className="text-sm text-text-secondary">
                        {s.startTime} – {s.endTime}
                      </span>
                    </div>
                  )
                })
              )}
            </div>
          )}
        </div>

        {/* Bottom padding for sticky CTA */}
        <div className="h-24" />
      </div>

      {/* ═══ STICKY BOOKING CTA ═══ */}
      {showStickyBtn && !bookingOpen && activeServices.length > 0 && (
        <div
          className="fixed inset-x-0 z-40 flex justify-center px-5"
          style={{ bottom: 'calc(var(--bottom-nav-h) + var(--sai-bottom) + 0.75rem)' }}
        >
          <button
            className="w-full max-w-lg rounded-full bg-foreground py-3.5 text-sm font-bold text-background transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
            style={{ boxShadow: '0 -4px 20px rgba(var(--raw-dark-rgb), 0.2), 0 4px 12px rgba(var(--raw-dark-rgb), 0.15)' }}
            onClick={() => setBookingOpen(true)}
          >
            {minPrice
              ? `от ${minPrice.toLocaleString('ru-RU')} ₽ · Записаться`
              : 'Записаться'}
          </button>
        </div>
      )}

      {/* ═══ ALL REVIEWS — Dialog on desktop, Sheet on mobile ═══ */}
      {isDesktop ? (
        <Dialog open={reviewsOpen} onOpenChange={setReviewsOpen}>
          <DialogContent className="max-w-lg max-h-[80svh] overflow-y-auto rounded-2xl border border-border-rest p-0">
            <DialogHeader className="px-6 pt-6 pb-2">
              <DialogTitle className="font-display text-lg">
                Отзывы ({reviews?.length ?? 0})
              </DialogTitle>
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
              <SheetTitle className="font-display text-lg">
                Отзывы ({reviews?.length ?? 0})
              </SheetTitle>
            </SheetHeader>
            <div className="space-y-3 px-4 pb-[calc(1rem+var(--sai-bottom))]">
              {reviews?.map((r) => <ReviewCard key={r.id} review={r} />)}
            </div>
          </SheetContent>
        </Sheet>
      )}

      {master && (
        <BookingSheet
          master={master}
          open={bookingOpen}
          onOpenChange={(v) => { setBookingOpen(v); if (!v) setBookingServiceId(initialServiceId) }}
          triggerRef={bookBtnRef}
          initialServiceId={bookingServiceId}
        />
      )}
    </>
  )
}

export function MasterProfileSkeleton() {
  return (
    <div className="min-h-dvh bg-surface-base">
      {/* Hero skeleton */}
      <Skeleton className="h-64 w-full rounded-none sm:h-72" />

      {/* Profile info skeleton */}
      <div className="-mt-8 px-5 sm:px-8">
        <div className="flex items-end gap-4">
          <Skeleton className="h-20 w-20 shrink-0 rounded-full border-[3px] border-white sm:h-24 sm:w-24" />
          <div className="space-y-2 pb-1">
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        </div>
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      </div>

      {/* Button skeleton */}
      <div className="mt-6 px-5 sm:px-8">
        <Skeleton className="h-12 w-full rounded-full" />
      </div>

      {/* Tab skeleton */}
      <div className="mt-4 flex gap-2 px-5 sm:px-8">
        <Skeleton className="h-9 w-20 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-20 rounded-full" />
      </div>

      {/* Content skeleton */}
      <div className="mt-6 space-y-3 px-5 sm:px-8">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

export function MasterNotFound() {
  return (
    <div data-testid="master-profile-not-found" className="flex min-h-[60dvh] flex-col items-center justify-center px-5 text-center">
      <p className="font-display text-lg text-foreground">Мастер не найден</p>
      <p className="mt-2 text-sm text-text-muted">Возможно, профиль был удалён или перемещён</p>
      <Link
        href="/masters"
        className="mt-4 rounded-full bg-foreground px-6 py-2.5 text-sm font-bold text-background transition-transform hover:scale-[1.03]"
      >
        К каталогу мастеров
      </Link>
    </div>
  )
}
