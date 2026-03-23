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
    colorClass: 'bg-yellow-100 text-yellow-700',
    explain: 'Ожидает подтверждения мастером',
  },
  CONFIRMED: {
    label: 'Подтверждена',
    shortLabel: 'Подтверждена',
    variant: 'default',
    colorClass: 'bg-green-100 text-green-700',
    explain: 'Всё готово, ждём вас!',
  },
  CLIENT_ARRIVED: {
    label: 'Клиент на месте',
    shortLabel: 'На месте',
    variant: 'default',
    colorClass: 'bg-teal-100 text-teal-700',
    explain: 'Клиент на месте, услуга оказывается',
  },
  COMPLETED: {
    label: 'Завершена',
    shortLabel: 'Завершена',
    variant: 'outline',
    colorClass: 'bg-blue-100 text-blue-700',
    explain: 'Визит завершён',
  },
  CANCELLED: {
    label: 'Отменена',
    shortLabel: 'Отменена',
    variant: 'destructive',
    colorClass: 'bg-red-100 text-red-700',
    explain: 'Запись отменена',
  },
  NO_SHOW: {
    label: 'Клиент не пришёл',
    shortLabel: 'Неявка',
    variant: 'destructive',
    colorClass: 'bg-gray-100 text-gray-700',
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
  colorClass: 'bg-gray-100 text-gray-700',
  explain: '',
}

/** Returns meta for a booking status with safe fallback for unknown values */
export function getBookingStatusMeta(status: string): BookingStatusMeta {
  return BOOKING_STATUS_META[status as BookingStatus] ?? { ...FALLBACK_STATUS_META, label: status, shortLabel: status }
}
