import type { ClientSegment, ClientRiskLevel, ClientSort } from '@/types/api'

/**
 * Segments are CATEGORICAL — hue is the distinguishing information, so these
 * stay on the palette rather than collapsing onto `state-*`. The `-600` text
 * shades were sub-AA on white (green-600 ≈ 3.0:1); moved to `-700` + an
 * explicit dark pair so the chips read in both themes.
 */
export const SEGMENT_META: Record<ClientSegment, { label: string; className: string }> = {
  NEW: { label: 'Новый', className: 'bg-blue-500/10 text-blue-700 border-blue-500/20 dark:text-blue-300' },
  RETURNING: { label: 'Возвращается', className: 'bg-violet-500/10 text-violet-700 border-violet-500/20 dark:text-violet-300' },
  LOYAL: { label: 'Постоянный', className: 'bg-green-500/10 text-green-700 border-green-500/20 dark:text-green-300' },
  LAPSED: { label: 'Давно не был', className: 'bg-gray-500/10 text-gray-600 border-gray-500/20 dark:text-gray-300' },
}

/** Risk is ORDINAL (low → high), so it rides the semantic state tokens. */
export const RISK_META: Record<ClientRiskLevel, { label: string; className: string }> = {
  LOW: { label: 'Низкий', className: 'bg-state-success/10 text-state-success border-state-success/20' },
  MEDIUM: { label: 'Средний', className: 'bg-state-warning/10 text-state-warning border-state-warning/20' },
  HIGH: { label: 'Высокий', className: 'bg-state-error/10 text-state-error border-state-error/20' },
}

export const SORT_OPTIONS: { value: ClientSort; label: string }[] = [
  { value: 'LAST_VISIT_DESC', label: 'Последний визит' },
  { value: 'NAME_ASC', label: 'По имени' },
  { value: 'SPEND_DESC', label: 'По расходам' },
  { value: 'RATING_DESC', label: 'По рейтингу' },
]

export function formatRubles(amount: number): string {
  return `${amount.toLocaleString('ru-RU')} \u20BD`
}
