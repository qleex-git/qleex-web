'use client'

import { useState } from 'react'
import { Smartphone } from 'lucide-react'
import { useSessions, useRevokeSession, useRevokeOtherSessions } from '@/hooks/useSessions'
import { Button } from '@/components/ui/button'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'

/**
 * Phase C4.1 — extracted from profile/security/page.tsx 755-LoC monolith.
 *
 * Active-sessions card. Lists the user's logged-in sessions with
 * per-row revoke + a "revoke all others" bulk action gated by an
 * AlertDialog (Phase A2 pattern). The device-label + relative-time
 * helpers live alongside the component since nothing else uses them.
 */
export function SessionsSection() {
  const sessions = useSessions()
  const revokeOne = useRevokeSession()
  const revokeOther = useRevokeOtherSessions()
  const [confirmRevokeOpen, setConfirmRevokeOpen] = useState(false)

  if (sessions.isLoading) {
    return (
      <section
        data-testid="security-sessions-section"
        className="mt-4 rounded-2xl border border-border-rest bg-white p-5"
      >
        <div className="h-6 w-48 motion-shimmer rounded-md" />
        <div className="mt-3 space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-12 motion-shimmer rounded-xl" />
          ))}
        </div>
      </section>
    )
  }

  const list = sessions.data ?? []
  if (list.length === 0) return null

  const hasOther = list.some((s) => !s.current)

  return (
    <section
      data-testid="security-sessions-section"
      className="mt-4 rounded-2xl border border-border-rest bg-white p-5"
    >
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
          <Smartphone size={18} />
        </div>
        <div>
          <h2 className="font-medium text-foreground">Активные сессии</h2>
          <p className="text-sm text-text-secondary">Где вы вошли в аккаунт</p>
        </div>
      </div>
      <ul className="space-y-2">
        {list.map((s) => {
          const deviceLabel = formatDeviceLabel(s.userAgent)
          const ago = formatLastUsed(s.lastUsedAt ?? s.createdAt)
          const ip = s.ipPrefix ?? 'IP неизвестен'
          return (
            <li
              key={s.id}
              data-testid={`session-row-${s.id}`}
              className="flex items-center gap-3 rounded-xl border border-border-rest bg-surface-tinted/40 p-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-text-muted">
                <Smartphone size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate text-[13px] font-medium text-foreground">
                  {deviceLabel}
                  {s.current && (
                    <span
                      data-testid="session-current-chip"
                      className="ml-2 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary align-middle"
                    >
                      Текущая
                    </span>
                  )}
                </p>
                <p className="truncate text-[11px] text-text-muted">{ago} · {ip}</p>
              </div>
              {!s.current && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={revokeOne.isPending}
                  data-testid={`session-revoke-${s.id}`}
                  onClick={() => revokeOne.mutate(s.id)}
                  aria-label="Завершить сеанс"
                  className="shrink-0 text-xs"
                >
                  {revokeOne.isPending && revokeOne.variables === s.id ? 'Завершаем…' : 'Завершить'}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-3 text-[11px] text-text-muted">
        После завершения сеанс полностью пропадёт в течение 15 минут (на других устройствах).
      </p>
      {hasOther && (
        <div className="mt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={revokeOther.isPending}
            data-testid="security-revoke-other"
            onClick={() => setConfirmRevokeOpen(true)}
          >
            {revokeOther.isPending ? 'Завершаем…' : 'Завершить все остальные'}
          </Button>
        </div>
      )}
      <ConfirmDestructiveDialog
        open={confirmRevokeOpen}
        onOpenChange={setConfirmRevokeOpen}
        title="Завершить остальные сеансы?"
        description="Все сеансы кроме текущего будут отключены в течение 15 минут."
        confirmLabel="Завершить"
        pendingLabel="Завершаем…"
        pending={revokeOther.isPending}
        onConfirm={() => {
          revokeOther.mutate(undefined, { onSuccess: () => setConfirmRevokeOpen(false) })
        }}
        testId="security-revoke-other-confirm"
      />
    </section>
  )
}

/**
 * Lightweight UA → device-label parser. We don't ship a full ua-parser-js
 * (extra bundle weight for one bullet) — the patterns here cover ≥99 % of
 * real traffic; anything else falls back to «Неизвестное устройство».
 */
function formatDeviceLabel(ua: string | null): string {
  if (!ua) return 'Неизвестное устройство'
  const lower = ua.toLowerCase()
  if (lower.includes('iphone')) return 'iPhone'
  if (lower.includes('ipad')) return 'iPad'
  if (lower.includes('android')) return 'Android'
  if (lower.includes('mac os x') || lower.includes('macintosh')) return 'Mac'
  if (lower.includes('windows')) return 'Windows'
  if (lower.includes('linux')) return 'Linux'
  return 'Браузер'
}

/**
 * «5 минут назад», «вчера», «3 дня назад» — coarse RU phrasing matching the
 * rest of the app's relative-time labels.
 */
function formatLastUsed(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  const diffMs = Date.now() - t
  if (diffMs < 60_000) return 'только что'
  const min = Math.floor(diffMs / 60_000)
  if (min < 60) return `${min} мин назад`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} ч назад`
  const day = Math.floor(hr / 24)
  if (day === 1) return 'вчера'
  if (day < 7) return `${day} дн назад`
  if (day < 30) return `${Math.floor(day / 7)} нед назад`
  return new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}
