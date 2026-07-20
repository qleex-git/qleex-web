import type { MasterSort } from '@/types/api'

/* ── Sort options ────────────────────────────────────────────────── */

export const SORT_OPTIONS: { value: MasterSort; label: string }[] = [
  { value: 'DEFAULT', label: 'Лучшие' },
  { value: 'RATING', label: 'По рейтингу' },
  { value: 'POPULAR', label: 'Популярные' },
  { value: 'NEWEST', label: 'Новые' },
]

export const GEO_SORT: { value: MasterSort; label: string } = { value: 'DISTANCE', label: 'Рядом' }

/* Категории — в едином модуле '@/lib/categories' (CATEGORY_OPTIONS). */

/* ── Card gradient fallbacks ─────────────────────────────────────── */

export const CARD_GRADIENTS = [
  'var(--gradient-card-1)',
  'var(--gradient-card-2)',
  'var(--gradient-card-3)',
  'var(--gradient-card-4)',
  'var(--gradient-card-5)',
]

/* ── Plural helper ───────────────────────────────────────────────── */

export function pluralMasters(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'мастер'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'мастера'
  return 'мастеров'
}
