'use client'

import { MapPin, Search } from 'lucide-react'
import { track } from '@/lib/analytics'
import { useEffect } from 'react'
import { EmptyState } from '@/components/shared/EmptyState'

type EmptyReason = 'no_supply' | 'no_filter_results'

interface CityEmptyStateProps {
  reason: EmptyReason
  cityName: string
  cityId?: string
  onBrowseAll?: () => void
  /** «Сбросить фильтры» — clears the narrow filters that produced the empty result. */
  onResetFilters?: () => void
}

// Shared icon/title/description overrides — CityEmptyState's 64px circle +
// tighter copy sizing doesn't match EmptyState's default/compact scale, so
// the container/title/description classes are fully overridden here rather
// than merged (see EmptyState's `iconClassName`/`titleClassName`/
// `descriptionClassName` escape hatches).
const ICON_WRAPPER_CLASS = 'mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface-tinted'
const TITLE_CLASS = 'font-display text-lg font-semibold text-foreground'
const DESCRIPTION_CLASS = 'mt-2 max-w-xs text-sm text-text-secondary'

const OUTLINE_BTN_CLASS =
  'mt-5 rounded-full border border-border-interactive px-6 py-2.5 text-sm font-medium text-text-secondary transition-colors hover:border-border-focus hover:bg-surface-tinted'

export function CityEmptyState({ reason, cityName, cityId, onBrowseAll, onResetFilters }: CityEmptyStateProps) {
  useEffect(() => {
    if (reason === 'no_supply' && cityId) {
      track('city_no_supply_viewed', { cityId, cityName })
    }
  }, [reason, cityId, cityName])

  if (reason === 'no_filter_results') {
    return (
      <EmptyState
        data-testid="empty-filter-results"
        className="justify-center py-16"
        icon={<Search size={24} className="text-primary" />}
        iconClassName={ICON_WRAPPER_CLASS}
        title="Ничего не найдено"
        titleClassName={TITLE_CLASS}
        description="Попробуйте изменить фильтры или поисковый запрос"
        descriptionClassName={DESCRIPTION_CLASS}
        actions={
          /* A filtered-empty result must offer a way back out of the filter.
             Falls back to «Все города» when the caller didn't wire a reset. */
          onResetFilters ? (
            <button data-testid="empty-filter-reset" className={OUTLINE_BTN_CLASS} onClick={onResetFilters}>
              Сбросить фильтры
            </button>
          ) : onBrowseAll ? (
            <button data-testid="empty-browse-all-cities" className={OUTLINE_BTN_CLASS} onClick={onBrowseAll}>
              Посмотреть все города
            </button>
          ) : null
        }
      />
    )
  }

  return (
    <EmptyState
      data-testid="empty-no-supply"
      className="justify-center py-16"
      icon={<MapPin size={24} className="text-primary" />}
      iconClassName={ICON_WRAPPER_CLASS}
      title={`В городе ${cityName} пока нет мастеров`}
      titleClassName={TITLE_CLASS}
      description="Совсем скоро здесь появятся лучшие специалисты"
      descriptionClassName={DESCRIPTION_CLASS}
      actions={
        onBrowseAll && (
          <button className={OUTLINE_BTN_CLASS} onClick={onBrowseAll}>
            Посмотреть все города
          </button>
        )
      }
    />
  )
}
