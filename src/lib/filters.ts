// Категории переехали в единый модуль: импортируйте CATEGORY_OPTIONS /
// getCategoryLabel / CategoryIcon из '@/lib/categories'.

export const PRICE_PRESETS: { label: string; min?: number; max?: number }[] = [
  { label: 'До 1 000 ₽', max: 1000 },
  { label: '1 000–3 000 ₽', min: 1000, max: 3000 },
  { label: '3 000–5 000 ₽', min: 3000, max: 5000 },
  { label: 'От 5 000 ₽', min: 5000 },
]

export const RATING_OPTIONS: { label: string; value: number | undefined }[] = [
  { label: 'Любой', value: undefined },
  { label: '4.0+', value: 4.0 },
  { label: '4.5+', value: 4.5 },
]

export function formatPriceRange(min?: number, max?: number): string {
  if (min != null && max != null) return `${min.toLocaleString('ru-RU')}–${max.toLocaleString('ru-RU')} ₽`
  if (min != null) return `От ${min.toLocaleString('ru-RU')} ₽`
  if (max != null) return `До ${max.toLocaleString('ru-RU')} ₽`
  return 'Цена'
}
