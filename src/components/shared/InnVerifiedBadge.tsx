'use client'

import { ShieldCheck } from 'lucide-react'

interface InnVerifiedBadgeProps {
  taxStatus?: 'NOT_SET' | 'NPD' | 'IP' | 'OOO'
  innVerified?: boolean
  innMasked?: string
  /** Compact variant for cards — icon only with tooltip. */
  compact?: boolean
}

/**
 * V41+V42 — public-facing «ИНН подтверждён ФНС» chip on master profile.
 *
 * Renders only when `innVerified === true` (background async verification
 * via [InnVerificationService] writes the flag through statusnpd.nalog.ru).
 * Falsy / undefined → returns null (no badge — UI tolerates legacy masters
 * who haven't been re-verified yet).
 *
 * Mapping by tax status:
 *   - NPD → «Самозанятый, ИНН подтверждён ФНС»
 *   - IP  → «ИП, ИНН подтверждён ФНС»
 *   - OOO → «ООО, ИНН подтверждён ФНС»
 *   - NOT_SET / undefined → null (no badge — wizard not completed)
 *
 * The badge is a trust signal for clients per ЗоЗПП ст.10 (pre-purchase
 * disclosure of провайдер identity) — when shown, it says the platform
 * has cross-checked the master's tax status with the federal registry.
 */
export function InnVerifiedBadge({
  taxStatus,
  innVerified,
  innMasked,
  compact = false,
}: InnVerifiedBadgeProps) {
  if (!innVerified || !taxStatus || taxStatus === 'NOT_SET') return null

  const statusLabel = (() => {
    switch (taxStatus) {
      case 'NPD': return 'Самозанятый'
      case 'IP': return 'ИП'
      case 'OOO': return 'ООО'
    }
  })()

  return (
    <span
      data-testid="inn-verified-badge"
      title={innMasked ? `${statusLabel}, ИНН ${innMasked} (подтверждён ФНС)` : `${statusLabel}, ИНН подтверждён ФНС`}
      className="inline-flex items-center gap-1 rounded-lg bg-state-success/10 px-2 py-1 text-xs font-medium text-state-success"
    >
      <ShieldCheck size={12} className="shrink-0" />
      {!compact && (
        <span>
          {statusLabel} · ИНН подтверждён ФНС
        </span>
      )}
    </span>
  )
}
