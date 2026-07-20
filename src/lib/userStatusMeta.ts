export interface UserStatusMeta {
  label: string
  badgeVariant: 'default' | 'secondary' | 'destructive' | 'outline'
  colorClass: string
}

const STATUS_REGISTRY: Record<string, UserStatusMeta> = {
  // SUSPENDED is a *recoverable* hold → warning, not error; that keeps it visually
  // distinct from the terminal BANNED / PENDING_DELETION pair (as the old
  // orange-vs-red split did) without inventing a fifth state colour.
  ACTIVE:            { label: 'Активен',      badgeVariant: 'default',      colorClass: 'bg-state-success/10 text-state-success'},
  SUSPENDED:         { label: 'Заблокирован', badgeVariant: 'destructive',  colorClass: 'bg-state-warning/10 text-state-warning' },
  PENDING_DELETION:  { label: 'Удаляется',    badgeVariant: 'destructive',  colorClass: 'bg-state-error/10 text-state-error' },
  BANNED:            { label: 'Забанен',      badgeVariant: 'destructive',  colorClass: 'bg-state-error/10 text-state-error' },
  DELETED:           { label: 'Удалён',       badgeVariant: 'outline',      colorClass: 'bg-muted text-foreground/60' },
}

const FALLBACK_STATUS: UserStatusMeta = {
  label: 'Неизвестно',
  badgeVariant: 'outline',
  colorClass: 'bg-muted text-foreground/60',
}

/** Returns meta for a user status with safe fallback for unknown values */
export function getUserStatusMeta(status: string): UserStatusMeta {
  return STATUS_REGISTRY[status] ?? { ...FALLBACK_STATUS, label: status }
}
