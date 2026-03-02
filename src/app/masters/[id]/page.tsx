'use client'

import { useState, useEffect } from 'react'
import { use } from 'react'
import Image from 'next/image'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BookingSheet } from '@/components/shared/BookingSheet'
import { StarRating } from '@/components/shared/StarRating'
import { ReviewCard } from '@/components/shared/ReviewCard'
import { useMaster } from '@/hooks/useMasters'
import { useMasterReviews } from '@/hooks/useReviews'
import { Clock, MapPin, ChevronLeft, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { track } from '@/lib/analytics'

function initials(name: string) {
  return name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
}

export default function MasterProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data: master, isLoading, error } = useMaster(id)
  const { data: reviews } = useMasterReviews(id)
  const [bookingOpen, setBookingOpen] = useState(false)

  useEffect(() => {
    if (master) {
      track('master_profile_viewed', { masterId: id, masterName: master.displayName, city: master.city })
    }
  }, [master, id])

  if (isLoading) return <MasterProfileSkeleton />

  if (error || !master) {
    return (
      <div data-testid="master-profile-not-found" className="mx-auto max-w-lg px-4 pt-8 text-center text-muted-foreground">
        <p>Мастер не найден</p>
        <Link href="/masters" className="mt-2 text-sm text-primary underline block">
          ← Назад к каталогу
        </Link>
      </div>
    )
  }

  const activeServices = master.services.filter((s) => s.active)

  return (
    <>
      <div className="mx-auto max-w-lg">
        {/* Back */}
        <div className="sticky top-0 z-10 bg-background/80 backdrop-blur px-4 py-2">
          <Link
            href="/masters"
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground w-fit"
          >
            <ChevronLeft size={16} /> Мастера
          </Link>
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
            </div>
          </div>

          <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
            <ShieldCheck size={14} className="shrink-0" />
            <span>
              {master.cancellationWindowHours === 0
                ? 'Бесплатная отмена в любое время'
                : `Бесплатная отмена за ${master.cancellationWindowHours}ч`}
            </span>
          </div>

          <Button
            data-testid="master-profile-book-btn"
            className="mt-3 w-full rounded-2xl h-12 font-semibold"
            onClick={() => setBookingOpen(true)}
            disabled={activeServices.length === 0}
          >
            {activeServices.length === 0 ? 'Нет доступных услуг' : 'Записаться'}
          </Button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="services" className="px-4">
          <TabsList className="w-full rounded-2xl mb-4">
            <TabsTrigger data-testid="master-profile-services-tab" value="services" className="flex-1 rounded-xl">
              Услуги
            </TabsTrigger>
            {master.portfolio.length > 0 && (
              <TabsTrigger value="portfolio" className="flex-1 rounded-xl">
                Портфолио
              </TabsTrigger>
            )}
            <TabsTrigger value="reviews" className="flex-1 rounded-xl">
              Отзывы{reviews && reviews.length > 0 ? ` (${reviews.length})` : ''}
            </TabsTrigger>
            <TabsTrigger value="schedule" className="flex-1 rounded-xl">
              Расписание
            </TabsTrigger>
          </TabsList>

          {/* Services */}
          <TabsContent value="services" className="space-y-2 pb-4">
            {activeServices.length === 0 && (
              <p className="text-center text-muted-foreground py-6">Услуги не добавлены</p>
            )}
            {activeServices.map((s) => (
              <div key={s.id} data-testid="master-profile-service-item" className="rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <p className="font-medium">{s.title}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1.5">
                      <Clock size={11} /> {s.durationMinutes} мин
                    </p>
                  </div>
                  {s.price > 0 && (
                    <div className="text-right shrink-0">
                      <Badge variant="secondary" className="rounded-xl text-sm font-semibold px-2.5">
                        {s.price} ₽
                      </Badge>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </TabsContent>

          {/* Portfolio */}
          {master.portfolio.length > 0 && (
            <TabsContent value="portfolio" className="pb-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {master.portfolio.map((photo) => (
                  <div key={photo.id} className="aspect-square rounded-xl overflow-hidden bg-muted">
                    <Image
                      src={photo.url}
                      alt=""
                      width={200}
                      height={200}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </TabsContent>
          )}

          {/* Reviews */}
          <TabsContent value="reviews" className="pb-4 space-y-2">
            {!reviews || reviews.length === 0 ? (
              <p className="text-center text-muted-foreground py-6">Пока нет отзывов</p>
            ) : (
              reviews.map((r) => <ReviewCard key={r.id} review={r} />)
            )}
          </TabsContent>

          {/* Schedule */}
          <TabsContent value="schedule" className="pb-4 space-y-2">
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
          </TabsContent>
        </Tabs>
      </div>

      {master && (
        <BookingSheet master={master} open={bookingOpen} onOpenChange={setBookingOpen} />
      )}
    </>
  )
}

const DAY_NAMES: Record<string, string> = {
  MONDAY: 'Понедельник',
  TUESDAY: 'Вторник',
  WEDNESDAY: 'Среда',
  THURSDAY: 'Четверг',
  FRIDAY: 'Пятница',
  SATURDAY: 'Суббота',
  SUNDAY: 'Воскресенье',
}

function MasterProfileSkeleton() {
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
