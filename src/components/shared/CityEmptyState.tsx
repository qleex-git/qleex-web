'use client'

import { MapPin, Search } from 'lucide-react'
import { track } from '@/lib/analytics'
import { useEffect } from 'react'

type EmptyReason = 'no_supply' | 'no_filter_results'

interface CityEmptyStateProps {
  reason: EmptyReason
  cityName: string
  cityId?: string
  onBrowseAll?: () => void
}

export function CityEmptyState({ reason, cityName, cityId, onBrowseAll }: CityEmptyStateProps) {
  useEffect(() => {
    if (reason === 'no_supply' && cityId) {
      track('city_no_supply_viewed', { cityId, cityName })
    }
  }, [reason, cityId, cityName])

  if (reason === 'no_filter_results') {
    return (
      <div data-testid="empty-filter-results" className="flex flex-col items-center justify-center py-16 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
          <Search size={24} className="text-primary" />
        </div>
        <p className="font-display text-lg font-semibold text-foreground">Ничего не найдено</p>
        <p className="mt-2 max-w-xs text-sm text-text-secondary">
          Попробуйте изменить фильтры или поисковый запрос
        </p>
      </div>
    )
  }

  return (
    <div data-testid="empty-no-supply" className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted">
        <MapPin size={24} className="text-primary" />
      </div>
      <p className="font-display text-lg font-semibold text-foreground">
        В городе {cityName} пока нет мастеров
      </p>
      <p className="mt-2 max-w-xs text-sm text-text-secondary">
        Совсем скоро здесь появятся лучшие специалисты
      </p>
      {onBrowseAll && (
        <button
          className="mt-5 rounded-full border border-border-interactive px-6 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted"
          onClick={onBrowseAll}
        >
          Посмотреть все города
        </button>
      )}
    </div>
  )
}
