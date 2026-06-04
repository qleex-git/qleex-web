export const STAFF_ROLES = ['SUPPORT', 'FINANCE', 'ADMIN', 'SUPER_ADMIN'] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

export function isStaffRole(role: string): role is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(role)
}

/** Only SUPER_ADMIN may manage ADMINs (gates the "Админы" tab in the staff console). */
export function isSuperAdmin(role: string): boolean {
  return role === 'SUPER_ADMIN'
}
