export interface UserStatusMeta {
  label: string
  badgeVariant: 'default' | 'secondary' | 'destructive' | 'outline'
  colorClass: string
}

const STATUS_REGISTRY: Record<string, UserStatusMeta> = {
  ACTIVE:            { label: 'Активен',      badgeVariant: 'default',      colorClass: 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-300'},
  SUSPENDED:         { label: 'Заблокирован', badgeVariant: 'destructive',  colorClass: 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300' },
  PENDING_DELETION:  { label: 'Удаляется',    badgeVariant: 'destructive',  colorClass: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300' },
  BANNED:            { label: 'Забанен',      badgeVariant: 'destructive',  colorClass: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300' },
  DELETED:           { label: 'Удалён',       badgeVariant: 'outline',      colorClass: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300' },
}

const FALLBACK_STATUS: UserStatusMeta = {
  label: 'Неизвестно',
  badgeVariant: 'outline',
  colorClass: 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300',
}

/** Returns meta for a user status with safe fallback for unknown values */
export function getUserStatusMeta(status: string): UserStatusMeta {
  return STATUS_REGISTRY[status] ?? { ...FALLBACK_STATUS, label: status }
}
