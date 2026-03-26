'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { BookingSheet } from '@/components/shared/BookingSheet'
import { ReviewCard } from '@/components/shared/ReviewCard'
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { useViewerContext } from '@/hooks/useViewerContext'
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
      ([entry]) => {
        if (!entry.isIntersecting && !bookingOpen) {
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

  const { data: viewerCtx } = useViewerContext(masterId)
  const trackedRef = useRef(false)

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
      <div className="mx-auto max-w-lg">
        {/* Back */}
        <div className="sticky top-0 z-10 bg-popover/80 backdrop-blur px-4 py-2">
          <div className="flex items-center justify-between">
            <Link
              href="/masters"
              aria-label="Назад"
              className="flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground min-h-11 min-w-11 w-fit rounded-xl"
            >
              <ChevronLeft size={16} /> Мастера
            </Link>
            <FavoriteButton masterId={masterId} size="md" source="profile" />
          </div>
        </div>

        {/* Header */}
        <MasterProfileHeader
          displayName={master.displayName}
          avatarUrl={master.avatarUrl}
          city={master.city}
          bio={master.bio}
          averageRating={master.averageRating}
          reviewCount={master.reviewCount}
          premium={master.premium}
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
        />

        {/* Book button */}
        <div className="px-4 pb-4">
          <Button
            ref={bookBtnRef}
            data-testid="master-profile-book-btn"
            className="mt-3 w-full rounded-2xl h-12 font-semibold"
            onClick={() => setBookingOpen(true)}
            disabled={activeServices.length === 0}
          >
            {activeServices.length === 0 ? 'Нет доступных услуг' : 'Записаться'}
          </Button>
        </div>

        {/* Tabs — horizontal scroll */}
        <div className="px-4">
          <div className="flex overflow-x-auto scrollbar-none snap-x snap-mandatory gap-1 rounded-2xl bg-muted p-1 mb-4">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                data-testid={tab.value === 'services' ? 'master-profile-services-tab' : undefined}
                onClick={() => setActiveTab(tab.value)}
                className={cn(
                  'shrink-0 snap-start flex-1 rounded-xl py-2 px-3 text-sm font-medium transition-colors duration-[--duration-micro] whitespace-nowrap',
                  activeTab === tab.value
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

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
            />
          )}

          {/* Reviews */}
          {activeTab === 'reviews' && (
            <MasterReviewsPreview
              reviews={previewReviews}
              totalCount={reviews?.length ?? 0}
              onShowAll={() => setReviewsOpen(true)}
            />
          )}

          {/* Schedule */}
          {activeTab === 'schedule' && (
            <div className="pb-4 space-y-2">
              {master.schedule.length === 0 ? (
                <p className="text-center text-muted-foreground py-6">Расписание не указано</p>
              ) : (
                master.schedule.map((s) => (
                  <div
                    key={s.dayOfWeek}
                    className="flex items-center justify-between rounded-xl border border-border px-4 py-3"
                  >
                    <span className="text-sm font-medium capitalize">
                      {DAY_NAMES[s.dayOfWeek] ?? s.dayOfWeek}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {s.startTime} – {s.endTime}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sticky CTA */}
      {showStickyBtn && !bookingOpen && activeServices.length > 0 && (
        <div className="fixed bottom-[calc(var(--bottom-nav-h)+var(--sai-bottom)+0.75rem)] left-0 right-0 z-40 pointer-events-none flex justify-center px-4">
          <Button
            className="pointer-events-auto w-full max-w-lg rounded-2xl h-12 font-semibold shadow-lg"
            onClick={() => setBookingOpen(true)}
          >
            Записаться
          </Button>
        </div>
      )}

      {/* All reviews Sheet */}
      <Sheet open={reviewsOpen} onOpenChange={setReviewsOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[85svh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Отзывы ({reviews?.length ?? 0})</SheetTitle>
          </SheetHeader>
          <div className="space-y-2 px-4 pb-[calc(1rem+var(--sai-bottom))]">
            {reviews?.map((r) => <ReviewCard key={r.id} review={r} />)}
          </div>
        </SheetContent>
      </Sheet>

      {master && (
        <BookingSheet master={master} open={bookingOpen} onOpenChange={setBookingOpen} triggerRef={bookBtnRef} initialServiceId={initialServiceId} />
      )}
    </>
  )
}

export function MasterProfileSkeleton() {
  return (
    <div className="mx-auto max-w-lg px-4 pt-12 space-y-4">
      <div className="flex items-start gap-4">
        <Skeleton className="h-20 w-20 rounded-full shrink-0" />
        <div className="flex-1 space-y-2 pt-1">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      </div>
      <Skeleton className="h-12 w-full rounded-2xl" />
      <div className="space-y-2 pt-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

export function MasterNotFound() {
  return (
    <div data-testid="master-profile-not-found" className="mx-auto max-w-lg px-4 pt-8 text-center text-muted-foreground">
      <p>Мастер не найден</p>
      <Link href="/masters" className="mt-2 text-sm text-primary underline block">
        Назад к каталогу
      </Link>
    </div>
  )
}
