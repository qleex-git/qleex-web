'use client'

import { useQuery } from '@tanstack/react-query'
import { salonsApi, mastersApi } from '@/lib/api'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Building2 } from 'lucide-react'
import type { Salon } from '@/types/api'

interface Props {
  salonId: string
  initialSalon: Salon
}

export function SalonDetailClient({ salonId, initialSalon }: Props) {
  const { data: salon } = useQuery({
    queryKey: ['salon', salonId],
    queryFn: () => salonsApi.getById(salonId).then((r) => r.data.data!),
    initialData: initialSalon,
    staleTime: 30_000,
  })

  const { data: masters, isLoading: mastersLoading } = useQuery({
    queryKey: ['masters', 'salon', salonId],
    queryFn: () => mastersApi.list({ salonId }).then((r) => r.data.data ?? []),
    enabled: !!salonId,
  })

  const s = salon ?? initialSalon

  return (
    <div
      className="mx-auto max-w-lg"
      style={{ '--salon-color': s.primaryColor } as React.CSSProperties}
    >
      {/* Header */}
      <div className="px-4 pt-6 pb-4">
        <div className="flex items-center gap-4">
          {s.logoUrl ? (
            <Avatar className="h-16 w-16 rounded-2xl ring-2 ring-[var(--salon-color)]/20">
              <AvatarImage src={s.logoUrl} alt={s.name} className="object-cover" />
              <AvatarFallback className="rounded-2xl bg-[var(--salon-color)]/10 text-[var(--salon-color)] text-xl font-bold">
                {s.name[0]}
              </AvatarFallback>
            </Avatar>
          ) : (
            <div
              className="flex h-16 w-16 items-center justify-center rounded-2xl"
              style={{ backgroundColor: `${s.primaryColor}15`, color: s.primaryColor }}
            >
              <Building2 size={28} />
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold">{s.name}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {s.masterCount} {s.masterCount === 1 ? 'мастер' : s.masterCount < 5 ? 'мастера' : 'мастеров'}
            </p>
          </div>
        </div>
      </div>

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
