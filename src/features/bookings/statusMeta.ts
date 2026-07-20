import type { BookingStatus, PaymentStatus } from '@/types/api'

export interface BookingStatusMeta {
  label: string
  shortLabel: string
  variant: 'default' | 'secondary' | 'outline' | 'destructive'
  colorClass: string
  explain: string
}

export const BOOKING_STATUS_META: Record<BookingStatus, BookingStatusMeta> = {
  PENDING: {
    label: 'Ожидает подтверждения',
    shortLabel: 'Ожидает',
    variant: 'secondary',
    colorClass: 'bg-surface-gold text-text-gold border border-border-gold',
    explain: 'Ожидает подтверждения мастером',
  },
  CONFIRMED: {
    label: 'Подтверждена',
    shortLabel: 'Подтверждена',
    variant: 'default',
    colorClass: 'bg-state-success/10 text-state-success',
    explain: 'Всё готово, ждём вас!',
  },
  CLIENT_ARRIVED: {
    label: 'Клиент на месте',
    shortLabel: 'На месте',
    variant: 'default',
    colorClass: 'bg-surface-tinted text-primary',
    explain: 'Клиент на месте, услуга оказывается',
  },
  COMPLETED: {
    label: 'Завершена',
    shortLabel: 'Завершена',
    variant: 'outline',
    colorClass: 'bg-surface-tinted/50 text-text-muted',
    explain: 'Визит завершён',
  },
  CANCELLED: {
    label: 'Отменена',
    shortLabel: 'Отменена',
    variant: 'destructive',
    colorClass: 'bg-state-error/10 text-state-error',
    explain: 'Запись отменена',
  },
  NO_SHOW: {
    label: 'Клиент не пришёл',
    shortLabel: 'Неявка',
    variant: 'destructive',
    colorClass: 'bg-surface-base text-text-muted',
    explain: 'Неявка',
  },
} as const

export const PAYMENT_STATUS_META: Partial<Record<PaymentStatus, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }>> = {
  CREATING:   { label: 'Создаётся...', variant: 'secondary' },
  PENDING:    { label: 'Ожидает оплаты', variant: 'secondary' },
  AUTHORIZED: { label: 'Средства зарезервированы', variant: 'secondary' },
  CAPTURED:   { label: 'Оплачено', variant: 'default' },
  REFUNDED:   { label: 'Возврат', variant: 'outline' },
  FAILED:     { label: 'Ошибка оплаты', variant: 'destructive' },
  CANCELED:   { label: 'Отменена', variant: 'destructive' },
} as const

export type MasterAction = 'confirm' | 'arrive' | 'complete' | 'noShow' | 'cancel'

export function getMasterActions(status: BookingStatus): MasterAction[] {
  switch (status) {
    case 'PENDING':         return ['confirm', 'cancel']
    case 'CONFIRMED':       return ['arrive', 'noShow', 'cancel']
    case 'CLIENT_ARRIVED':  return ['complete']
    default:                return []
  }
}

export const ACTIVE_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'CLIENT_ARRIVED']

const FALLBACK_STATUS_META: BookingStatusMeta = {
  label: 'Неизвестный статус',
  shortLabel: 'Неизвестно',
  variant: 'outline',
  colorClass: 'bg-surface-tinted text-text-muted',
  explain: '',
}

/** Returns meta for a booking status with safe fallback for unknown values */
export function getBookingStatusMeta(status: string): BookingStatusMeta {
  return BOOKING_STATUS_META[status as BookingStatus] ?? { ...FALLBACK_STATUS_META, label: status, shortLabel: status }
}
