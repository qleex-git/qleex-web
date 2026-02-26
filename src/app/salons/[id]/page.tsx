'use client'

import { use } from 'react'
import { useQuery } from '@tanstack/react-query'
import { salonsApi, mastersApi } from '@/lib/api'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Building2, MapPin } from 'lucide-react'
import Link from 'next/link'

export default function SalonPublicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)

  const { data: salon, isLoading: salonLoading, error } = useQuery({
    queryKey: ['salon', id],
    queryFn: () => salonsApi.getById(id).then((r) => r.data.data!),
    enabled: !!id,
  })

  const { data: masters, isLoading: mastersLoading } = useQuery({
    queryKey: ['masters', 'salon', id],
    queryFn: () => mastersApi.list(undefined, id).then((r) => r.data.data ?? []),
    enabled: !!id,
  })

  if (salonLoading) return <SalonPublicSkeleton />

  if (error || !salon) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8 text-center text-muted-foreground">
        <p>Салон не найден</p>
        <Link href="/masters" className="mt-2 text-sm text-primary underline block">
          ← К каталогу мастеров
        </Link>
      </div>
    )
  }

  return (
    <div
      className="mx-auto max-w-lg"
      style={{ '--salon-color': salon.primaryColor } as React.CSSProperties}
    >
      {/* Header */}
      <div className="px-4 pt-6 pb-4">
        <div className="flex items-center gap-4">
          {salon.logoUrl ? (
            <Avatar className="h-16 w-16 rounded-2xl ring-2 ring-[var(--salon-color)]/20">
              <AvatarImage src={salon.logoUrl} alt={salon.name} className="object-cover" />
              <AvatarFallback className="rounded-2xl bg-[var(--salon-color)]/10 text-[var(--salon-color)] text-xl font-bold">
                {salon.name[0]}
              </AvatarFallback>
            </Avatar>
          ) : (
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl"
              style={{ backgroundColor: `${salon.primaryColor}15`, color: salon.primaryColor }}
            >
              <Building2 size={28} />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold">{salon.name}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {salon.masterCount} {salon.masterCount === 1 ? 'мастер' : salon.masterCount < 5 ? 'мастера' : 'мастеров'}
            </p>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-border mx-4" />

      {/* Masters list */}
      <div className="px-4 pt-4 pb-6">
        <h2 className="font-semibold mb-3">Наши мастера</h2>

        <div className="space-y-3">
          {mastersLoading &&
            Array.from({ length: 3 }).map((_, i) => <MasterCardSkeleton key={i} />)}

          {!mastersLoading && masters && masters.length === 0 && (
            <p className="text-center text-muted-foreground py-8">
              В салоне пока нет мастеров
            </p>
          )}

          {masters?.map((m) => (
            <MasterCard key={m.id} master={m} />
          ))}
        </div>
      </div>
    </div>
  )
}

function SalonPublicSkeleton() {
  return (
    <div className="mx-auto max-w-lg px-4 pt-6 space-y-4">
      <div className="flex items-center gap-4">
        <Skeleton className="h-16 w-16 rounded-2xl" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
      <div className="h-px bg-border" />
      <div className="space-y-3 pt-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <MasterCardSkeleton key={i} />
        ))}
      </div>
    </div>
  )
}
