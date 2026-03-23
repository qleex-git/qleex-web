'use client'

import { useState, useEffect, useRef, useMemo } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { BookingSheet } from '@/components/shared/BookingSheet'
import { StarRating } from '@/components/shared/StarRating'
import { ReviewCard } from '@/components/shared/ReviewCard'
import dynamic from 'next/dynamic'

const PortfolioCarousel = dynamic(
  () => import('@/components/shared/PortfolioCarousel').then(m => ({ default: m.PortfolioCarousel })),
  { ssr: false, loading: () => <div className="space-y-3">
    <Skeleton className="aspect-[4/3] w-full rounded-xl" />
    <div className="flex gap-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="aspect-square w-16 rounded-lg" />
      ))}
    </div>
  </div> }
)
import { Clock, Instagram, MapPin, Music2, ChevronLeft, Shield, ShieldCheck, Star } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { track } from '@/lib/analytics'
import { TrustSignals } from '@/components/shared/TrustSignals'
import { instagramUrl, tiktokUrl } from '@/lib/social'
import { FavoriteButton } from '@/components/shared/FavoriteButton'
import { useViewerContext } from '@/hooks/useViewerContext'
import type { MasterProfile, Review } from '@/types/api'

const BADGE_CONFIG: Record<string, { icon: typeof Shield; label: string; className: string }> = {
  experienced: { icon: Shield, label: 'Опытный', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  top_rated: { icon: Star, label: 'Топ рейтинг', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  phone_verified: { icon: ShieldCheck, label: 'Телефон подтверждён', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
}

export function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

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

  return (
    <>
      <div className="mx-auto max-w-lg">
        {/* Back */}
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur px-4 py-2">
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
        <div className="px-4 pb-4">
          <div className="flex items-start gap-4">
            <Avatar className="h-20 w-20 shrink-0 ring-2 ring-primary/20">
              <AvatarImage src={master.avatarUrl} alt={master.displayName} />
              <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                {initials(master.displayName)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0 pt-1">
              <div className="flex items-center gap-2">
                <h1 data-testid="master-profile-name" className="text-xl font-bold">{master.displayName}</h1>
                {master.premium && (
                  <Badge className="rounded-md bg-amber-500/15 text-amber-600 border-amber-500/20 text-xs px-2 py-0.5 font-semibold">
                    Premium
                  </Badge>
                )}
                {master.badges?.map((badge) => {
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
              {master.averageRating != null && master.reviewCount > 0 && (
                <div className="flex items-center gap-1.5 mt-0.5">
                  <StarRating value={master.averageRating} size="sm" readonly />
                  <span className="text-xs text-muted-foreground">({master.reviewCount})</span>
                </div>
              )}
              {master.city && (
                <p data-testid="master-profile-city" className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
                  <MapPin size={13} /> {master.city}
                </p>
              )}
              {master.bio && (
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{master.bio}</p>
              )}

              {(master.socialInstagram || master.socialTiktok) && (
                <div className="flex items-center gap-3 mt-2">
                  {master.socialInstagram && (
                    <a href={instagramUrl(master.socialInstagram)} target="_blank" rel="noopener noreferrer"
                       className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
                      <Instagram size={16} /> {master.socialInstagram}
                    </a>
                  )}
                  {master.socialTiktok && (
                    <a href={tiktokUrl(master.socialTiktok)} target="_blank" rel="noopener noreferrer"
                       className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
                      <Music2 size={16} /> {master.socialTiktok}
                    </a>
                  )}
                </div>
              )}

              {viewerCtx?.lastBookedServiceTitle && viewerCtx.canBookAgain && (
                <button
                  data-testid="viewer-rebook-link"
                  onClick={() => {
                    track('viewer_context_rebook_clicked', { masterId })
                    setBookingOpen(true)
                  }}
                  className="text-sm text-primary mt-1.5 hover:underline text-left"
                >
                  Последняя услуга: {viewerCtx.lastBookedServiceTitle} · Повторить
                </button>
              )}
            </div>
          </div>

          {master.trust && (
            <div className="mt-3">
              <TrustSignals trust={master.trust} />
            </div>
          )}

          <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
            <ShieldCheck size={14} className="shrink-0" />
            <span>
              {master.cancellationWindowHours === 0
                ? 'Бесплатная отмена в любое время'
                : `Бесплатная отмена за ${master.cancellationWindowHours}ч`}
            </span>
          </div>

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
                  'shrink-0 snap-start flex-1 rounded-xl py-2 px-3 text-sm font-medium transition-colors whitespace-nowrap',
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
            <div className="space-y-2 pb-4">
              {activeServices.length === 0 && (
                <p className="text-center text-muted-foreground py-6">Услуги не добавлены</p>
              )}
              {activeServices.map((s) => (
                <div key={s.id} data-testid="master-profile-service-item" className="rounded-2xl border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="font-medium">{s.title}</p>
                      {s.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{s.description}</p>
                      )}
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1.5">
                        <Clock size={11} /> {s.durationMinutes} мин
                      </p>
                    </div>
                    {s.variants && s.variants.length > 0 ? (
                      <div className="text-right shrink-0">
                        <Badge variant="secondary" className="rounded-xl text-sm font-semibold px-2.5">
                          от {Math.min(...s.variants.map(v => v.price))} ₽
                        </Badge>
                      </div>
                    ) : s.price > 0 ? (
                      <div className="text-right shrink-0">
                        <Badge variant="secondary" className="rounded-xl text-sm font-semibold px-2.5">
                          {s.price} ₽
                        </Badge>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Portfolio */}
          {activeTab === 'portfolio' && master.portfolio.length > 0 && (
            <PortfolioCarousel photos={master.portfolio} masterName={master.displayName} masterId={masterId} />
          )}

          {/* Reviews */}
          {activeTab === 'reviews' && (
            <div className="pb-4 space-y-2">
              {!reviews || reviews.length === 0 ? (
                <p className="text-center text-muted-foreground py-6">Пока нет отзывов</p>
              ) : (
                <>
                  {previewReviews.map((r) => <ReviewCard key={r.id} review={r} />)}
                  {reviews.length > 3 && (
                    <Button
                      variant="outline"
                      className="w-full rounded-xl"
                      onClick={() => setReviewsOpen(true)}
                    >
                      Все отзывы ({reviews.length})
                    </Button>
                  )}
                </>
              )}
            </div>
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
                    className="flex items-center justify-between rounded-xl border px-4 py-3"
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
