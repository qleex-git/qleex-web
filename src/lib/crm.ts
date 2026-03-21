import type { ClientSegment, ClientRiskLevel, ClientSort } from '@/types/api'

export const SEGMENT_META: Record<ClientSegment, { label: string; className: string }> = {
  NEW: { label: 'Новый', className: 'bg-blue-500/10 text-blue-600 border-blue-500/20' },
  RETURNING: { label: 'Возвращается', className: 'bg-violet-500/10 text-violet-600 border-violet-500/20' },
  LOYAL: { label: 'Постоянный', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  LAPSED: { label: 'Давно не был', className: 'bg-gray-500/10 text-gray-600 border-gray-500/20' },
}

export const RISK_META: Record<ClientRiskLevel, { label: string; className: string }> = {
  LOW: { label: 'Низкий', className: 'bg-green-500/10 text-green-600 border-green-500/20' },
  MEDIUM: { label: 'Средний', className: 'bg-amber-500/10 text-amber-600 border-amber-500/20' },
  HIGH: { label: 'Высокий', className: 'bg-red-500/10 text-red-600 border-red-500/20' },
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
