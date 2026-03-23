export interface RoleMeta {
  label: string
  badgeVariant: 'default' | 'secondary' | 'destructive' | 'outline'
  colorClass: string
}

const ROLE_REGISTRY: Record<string, RoleMeta> = {
  CLIENT:      { label: 'Клиент',       badgeVariant: 'outline',      colorClass: 'bg-gray-100 text-gray-700' },
  MASTER:      { label: 'Мастер',       badgeVariant: 'secondary',    colorClass: 'bg-violet-100 text-violet-700' },
  ADMIN:       { label: 'Админ',        badgeVariant: 'destructive',  colorClass: 'bg-red-100 text-red-700' },
  SUPPORT:     { label: 'Поддержка',    badgeVariant: 'default',      colorClass: 'bg-blue-100 text-blue-700' },
  FINANCE:     { label: 'Финансы',      badgeVariant: 'outline',      colorClass: 'bg-amber-100 text-amber-700' },
  SUPER_ADMIN: { label: 'Суперадмин',   badgeVariant: 'destructive',  colorClass: 'bg-red-100 text-red-800' },
}

const FALLBACK_ROLE: RoleMeta = {
  label: 'Неизвестно',
  badgeVariant: 'outline',
  colorClass: 'bg-gray-100 text-gray-700',
}

/** Returns meta for a user role with safe fallback for unknown values */
export function getRoleMeta(role: string): RoleMeta {
  return ROLE_REGISTRY[role] ?? { ...FALLBACK_ROLE, label: role }
}

/** All known role keys for filter UI */
export const KNOWN_ROLES = Object.keys(ROLE_REGISTRY)
