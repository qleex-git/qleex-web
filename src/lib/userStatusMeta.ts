export interface UserStatusMeta {
  label: string
  badgeVariant: 'default' | 'secondary' | 'destructive' | 'outline'
  colorClass: string
}

const STATUS_REGISTRY: Record<string, UserStatusMeta> = {
  ACTIVE:            { label: 'Активен',      badgeVariant: 'default',      colorClass: 'bg-green-100 text-green-700' },
  SUSPENDED:         { label: 'Заблокирован', badgeVariant: 'destructive',  colorClass: 'bg-orange-100 text-orange-700' },
  PENDING_DELETION:  { label: 'Удаляется',    badgeVariant: 'destructive',  colorClass: 'bg-red-100 text-red-700' },
  BANNED:            { label: 'Забанен',      badgeVariant: 'destructive',  colorClass: 'bg-red-100 text-red-700' },
  DELETED:           { label: 'Удалён',       badgeVariant: 'outline',      colorClass: 'bg-gray-100 text-gray-700' },
}

const FALLBACK_STATUS: UserStatusMeta = {
  label: 'Неизвестно',
  badgeVariant: 'outline',
  colorClass: 'bg-gray-100 text-gray-700',
}

/** Returns meta for a user status with safe fallback for unknown values */
export function getUserStatusMeta(status: string): UserStatusMeta {
  return STATUS_REGISTRY[status] ?? { ...FALLBACK_STATUS, label: status }
}
