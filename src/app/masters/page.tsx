'use client'

import { useState, useMemo } from 'react'
import { Input } from '@/components/ui/input'
import { MasterCard, MasterCardSkeleton } from '@/components/shared/MasterCard'
import { useMastersList } from '@/hooks/useMasters'
import { useCityStore } from '@/stores/city'
import { Search } from 'lucide-react'

export default function MastersPage() {
  const { selectedCity } = useCityStore()
  const { data: masters, isLoading, error } = useMastersList(selectedCity.slug)
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    if (!masters) return []
    const q = query.trim().toLowerCase()
    if (!q) return masters
    return masters.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.services.some((s) => s.title.toLowerCase().includes(q))
    )
  }, [masters, query])

  return (
    <div className="mx-auto max-w-lg px-4 pt-4">
      <h1 className="text-xl font-bold mb-3">
        Мастера · {selectedCity.name}
      </h1>

      {/* Search */}
      <div className="relative mb-4">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по имени или услуге"
          className="pl-9 rounded-2xl h-11"
        />
      </div>

      {/* List */}
      <div className="space-y-3 pb-4">
        {isLoading && Array.from({ length: 4 }).map((_, i) => <MasterCardSkeleton key={i} />)}

        {error && (
          <div className="text-center py-12 text-muted-foreground">
            <p>Не удалось загрузить мастеров</p>
            <p className="text-sm mt-1">Проверьте соединение и попробуйте снова</p>
          </div>
        )}

        {!isLoading && !error && filtered.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            {query
              ? 'Мастера не найдены. Попробуйте другой запрос.'
              : 'В этом городе пока нет мастеров'}
          </div>
        )}

        {filtered.map((master) => (
          <MasterCard key={master.id} master={master} />
        ))}
      </div>
    </div>
  )
}
