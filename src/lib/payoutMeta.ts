export type PayoutStatus = 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'
export type VerificationStatus = 'UNVERIFIED' | 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED'

export const PAYOUT_STATUS_META: Record<PayoutStatus, { label: string; colorClass: string }> = {
  PENDING: { label: 'Ожидает', colorClass: 'bg-state-warning/10 text-state-warning' },
  PROCESSING: { label: 'В обработке', colorClass: 'bg-state-info/10 text-state-info' },
  SUCCEEDED: { label: 'Выполнена', colorClass: 'bg-state-success/10 text-state-success' },
  FAILED: { label: 'Ошибка', colorClass: 'bg-state-error/10 text-state-error' },
  CANCELLED: { label: 'Отменена', colorClass: 'bg-muted text-foreground/60' },
}

export const PAYOUT_FLOW_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Банковский перевод',
  SELF_EMPLOYED_REGISTRY: 'Реестр самозанятых',
}

export const VERIFICATION_STATUS_META: Record<VerificationStatus, { label: string; colorClass: string }> = {
  UNVERIFIED:     { label: 'Не заполнены',    colorClass: 'bg-muted text-foreground/60' },
  PENDING_REVIEW: { label: 'На проверке',     colorClass: 'bg-state-warning/10 text-state-warning' },
  VERIFIED:       { label: 'Верифицированы',  colorClass: 'bg-state-success/10 text-state-success' },
  REJECTED:       { label: 'Отклонены',       colorClass: 'bg-state-error/10 text-state-error' },
}

export const PAYOUT_METHOD_LABELS: Record<string, string> = {
  CARD: 'Карта',
  BANK_ACCOUNT: 'Банковский счёт',
  SBP: 'СБП',
}

export const STUCK_HOURS_OPTIONS = [6, 12, 24, 48] as const

const TERMINAL = ['succeeded', 'canceled', 'refunded']

/** Stuck payment actions should be hidden for terminal provider statuses */
export function isTerminalProviderStatus(status?: string | null): boolean {
  return !status || TERMINAL.includes(status.toLowerCase())
}
