import type { MasterSort, ServiceCategory } from '@/types/api'

/* ── Sort options ────────────────────────────────────────────────── */

export const SORT_OPTIONS: { value: MasterSort; label: string }[] = [
  { value: 'DEFAULT', label: 'Лучшие' },
  { value: 'RATING', label: 'По рейтингу' },
  { value: 'POPULAR', label: 'Популярные' },
  { value: 'NEWEST', label: 'Новые' },
]

export const GEO_SORT: { value: MasterSort; label: string } = { value: 'DISTANCE', label: 'Рядом' }

/* ── Category options ────────────────────────────────────────────── */

export const CATEGORY_OPTIONS: { value: ServiceCategory; label: string }[] = [
  { value: 'HAIR', label: 'Волосы' },
  { value: 'NAILS', label: 'Ногти' },
  { value: 'MAKEUP', label: 'Макияж' },
  { value: 'BROWS_LASHES', label: 'Брови и ресницы' },
  { value: 'MASSAGE', label: 'Массаж' },
  { value: 'SKINCARE', label: 'Уход за кожей' },
  { value: 'HAIR_REMOVAL', label: 'Депиляция' },
  { value: 'OTHER', label: 'Другое' },
]

/* ── Card gradient fallbacks ─────────────────────────────────────── */

export const CARD_GRADIENTS = [
  'linear-gradient(145deg, var(--raw-violet) 0%, #A78BFA 60%, var(--raw-violet-light) 100%)',
  'linear-gradient(145deg, var(--raw-dark) 0%, var(--raw-text-deep) 50%, var(--raw-violet) 100%)',
  'linear-gradient(145deg, var(--raw-gold) 0%, #F0D78C 60%, var(--raw-gold-light) 100%)',
  'linear-gradient(145deg, #6D28D9 0%, var(--raw-violet) 50%, #C084FC 100%)',
  'linear-gradient(145deg, var(--raw-dark) 0%, var(--raw-text-deep) 40%, var(--raw-gold) 100%)',
]

/* ── Plural helper ───────────────────────────────────────────────── */

export function pluralMasters(n: number): string {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'мастер'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'мастера'
  return 'мастеров'
}
