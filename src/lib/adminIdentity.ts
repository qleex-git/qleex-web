import type { AdminUserDetail } from '@/types/admin'

/**
 * Shared admin person-identity helpers — one definition instead of the
 * `primaryIdentifier` copies that were duplicated across the users / staff /
 * support pages (kept the admin in "одном формате").
 */

/** Email-or-first non-Telegram identifier value (Telegram ids are opaque numbers). */
export function primaryIdentifier(u: AdminUserDetail): string {
  return (
    u.identifiers?.find((i) => i.provider !== 'TELEGRAM')?.value ??
    u.identifiers?.[0]?.value ??
    '—'
  )
}

/** Human name for a row: account name → master display name → null (caller shows the identifier). */
export function displayName(u: AdminUserDetail): string | null {
  return u.name ?? u.masterProfile?.displayName ?? null
}

/** Lowercased haystack for client-side search (name + all identifier values + id). */
export function searchHaystack(u: AdminUserDetail): string {
  const parts: string[] = [u.id]
  const name = displayName(u)
  if (name) parts.push(name)
  for (const i of u.identifiers ?? []) parts.push(i.value)
  return parts.join(' ').toLowerCase()
}
