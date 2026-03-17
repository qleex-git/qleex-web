export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'

export const PAYOUT_STATUS_META: Record<PayoutStatus, { label: string; colorClass: string }> = {
  PENDING: { label: 'Ожидает', colorClass: 'bg-yellow-100 text-yellow-700' },
  PROCESSING: { label: 'В обработке', colorClass: 'bg-blue-100 text-blue-700' },
  SUCCEEDED: { label: 'Выполнена', colorClass: 'bg-green-100 text-green-700' },
  FAILED: { label: 'Ошибка', colorClass: 'bg-red-100 text-red-700' },
  CANCELLED: { label: 'Отменена', colorClass: 'bg-gray-100 text-gray-700' },
}

export const PAYOUT_FLOW_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Банковский перевод',
  SELF_EMPLOYED_REGISTRY: 'Реестр самозанятых',
}

export const STUCK_HOURS_OPTIONS = [6, 12, 24, 48] as const

const TERMINAL = ['succeeded', 'canceled', 'refunded']

/** Stuck payment actions should be hidden for terminal provider statuses */
export function isTerminalProviderStatus(status?: string | null): boolean {
  return !status || TERMINAL.includes(status.toLowerCase())
}
