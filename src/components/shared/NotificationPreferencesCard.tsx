'use client'

import { useEffect, useState } from 'react'
import { Send, Mail, Bell, CalendarPlus, Moon, AlertCircle } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { Card } from '@/components/ui/card'
import { useNotificationPreferences, useUpdateNotificationPreferences } from '@/hooks/useNotificationPreferences'
import { usePushSubscription } from '@/hooks/usePushSubscription'
import { isTelegramNotificationsEnabled, isPushEnabled } from '@/lib/features'
import type { ChannelPreference, SuppressionCategory } from '@/types/api'

interface ChannelRowProps {
  icon: React.ReactNode
  label: string
  detail?: string | null
  preference: ChannelPreference
  onToggle: (value: boolean) => void
  disabled?: boolean
  tooltip?: string
}

function ChannelRow({ icon, label, detail, preference, onToggle, disabled, tooltip }: ChannelRowProps) {
  return (
    <div className="flex items-center justify-between px-4 py-3" title={tooltip}>
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-tinted">
          {icon}
        </div>
        <div>
          <p className="text-sm font-medium">{label}</p>
          {detail && <p className="text-xs text-text-muted">{detail}</p>}
        </div>
      </div>
      <Switch
        checked={preference.enabled}
        onCheckedChange={onToggle}
        disabled={disabled || !preference.editable}
      />
    </div>
  )
}

/**
 * Stage 5 — labels surfaced for the six SuppressionCategory toggles. Kept
 * in code (not i18n) for now because the categories themselves are
 * RU-domain product copy that matches the marketing-email subject lines.
 */
const CATEGORY_LABELS: Record<SuppressionCategory, { label: string; detail: string }> = {
  REBOOK_REMINDERS: {
    label: 'Напоминания о повторной записи',
    detail: 'Когда пора записаться снова',
  },
  DAILY_SUMMARY: {
    label: 'Ежедневная сводка',
    detail: 'Расписание на завтра (мастерам)',
  },
  BIRTHDAY_MESSAGES: {
    label: 'Поздравления с днём рождения',
    detail: 'Один раз в год',
  },
  AFTERCARE_TIPS: {
    label: 'Советы после процедуры',
    detail: 'Через несколько дней после визита',
  },
  ABANDONED_BOOKING: {
    label: 'Незавершённые бронирования',
    detail: 'Если оставили запись на полпути',
  },
  PROMO_CAMPAIGNS: {
    label: 'Промо-акции и спецпредложения',
    detail: 'Рекламные рассылки от Qleex',
  },
}

const CATEGORY_ORDER: SuppressionCategory[] = [
  'REBOOK_REMINDERS',
  'DAILY_SUMMARY',
  'BIRTHDAY_MESSAGES',
  'AFTERCARE_TIPS',
  'ABANDONED_BOOKING',
  'PROMO_CAMPAIGNS',
]

function detectBrowserTz(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Moscow'
  } catch {
    return 'Europe/Moscow'
  }
}

export function NotificationPreferencesCard() {
  const { data: prefs, isLoading } = useNotificationPreferences()
  const { mutate: updatePrefs } = useUpdateNotificationPreferences()
  const { permission, isSubscribed, subscribePush } = usePushSubscription()

  // Local draft for the quiet-hours time pickers. The Switch toggle gates
  // whether the section is visible; on save we send the triple as one
  // atomic PUT. Drafted separately from `prefs.quietHours` because the
  // user may type a partial value before hitting save.
  const [draftStart, setDraftStart] = useState('22:00')
  const [draftEnd, setDraftEnd] = useState('08:00')
  const [draftTz, setDraftTz] = useState<string>('')
  // Local flag — when user toggles ON, reveal the form but DO NOT persist
  // until they press "Save". Toggling OFF on an already-set window
  // persists clear immediately. Code-review HIGH fix: previously the
  // toggle ON saved 22:00–08:00 + detected-tz silently before user
  // could review. Declared HERE (above the loading early-return) so
  // hooks order is stable across renders.
  const [showQuietHoursDraft, setShowQuietHoursDraft] = useState(false)

  // Sync the draft from server state whenever prefs change (initial load
  // or after save). When the user has no quiet-hours set, we keep the
  // 22:00-08:00 + browser-tz defaults so the form is pre-filled when they
  // flip the enable toggle on.
  /* eslint-disable react-hooks/set-state-in-effect -- canonical "external
     value → form state" sync; server is source-of-truth for persisted
     quiet-hours, draft state must mirror it after every refetch. */
  useEffect(() => {
    if (!prefs) return
    if (prefs.quietHours) {
      setDraftStart(prefs.quietHours.start)
      setDraftEnd(prefs.quietHours.end)
      setDraftTz(prefs.quietHours.timezone)
    } else {
      setDraftTz((prev) => prev || detectBrowserTz())
    }
  }, [prefs])
  /* eslint-enable react-hooks/set-state-in-effect */

  if (isLoading || !prefs) {
    return (
      <Card variant="flat" padding="none" className="divide-y">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={`skeleton-channel-${i}`} className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <div className="space-y-1">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
            <Skeleton className="h-5 w-9 rounded-full" />
          </div>
        ))}
      </Card>
    )
  }

  function handlePushToggle(value: boolean) {
    if (value && !isSubscribed) {
      subscribePush()
      return
    }
    updatePrefs({ push: value })
  }

  const quietHoursEnabled = prefs.quietHours != null
  const formVisible = quietHoursEnabled || showQuietHoursDraft

  function handleQuietHoursToggle(value: boolean) {
    if (value) {
      setShowQuietHoursDraft(true)
      // No persist — user must press the "Сохранить" button below.
    } else {
      // Drop both server state AND the local draft visibility.
      setShowQuietHoursDraft(false)
      if (quietHoursEnabled) {
        updatePrefs({ clearQuietHours: true })
      }
    }
  }

  function handleSaveQuietHours() {
    updatePrefs({ quietHours: { start: draftStart, end: draftEnd, timezone: draftTz || detectBrowserTz() } })
    setShowQuietHoursDraft(false) // server state now non-null; flag no longer needed.
  }

  function handleCategoryToggle(category: SuppressionCategory, value: boolean) {
    updatePrefs({ categories: { [category]: value } })
  }

  const pushDetail = isSubscribed ? 'Этот браузер' : 'Не включены'
  const pushTooltip = permission === 'denied' ? 'Разрешите уведомления в настройках браузера' : undefined

  return (
    <div className="space-y-3">
      <Card variant="flat" padding="none" className="divide-y">
        {/* Telegram channel hidden behind a flag until Telegram delivery is live. */}
        {isTelegramNotificationsEnabled() && (
          <ChannelRow
            icon={<Send size={16} className="text-text-muted" />}
            label="Telegram"
            preference={prefs.telegram}
            onToggle={() => {}}
            disabled
          />
        )}
        <ChannelRow
          icon={<Mail size={16} className="text-text-muted" />}
          label="Email"
          detail={prefs.email.contactMasked}
          preference={prefs.email}
          onToggle={(v) => updatePrefs({ email: v })}
        />
        {/* SMS removed entirely. Push hidden temporarily until the mobile app ships. */}
        {isPushEnabled() && (
          <ChannelRow
            icon={<Bell size={16} className="text-text-muted" />}
            label="Push"
            detail={pushDetail}
            preference={prefs.push}
            onToggle={handlePushToggle}
            disabled={permission === 'denied'}
            tooltip={pushTooltip}
          />
        )}
      </Card>

      {/* Stage 5 — Тихие часы */}
      <Card data-testid="quiet-hours-section" variant="flat" padding="none">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-tinted">
              <Moon size={16} className="text-text-muted" />
            </div>
            <div>
              <p className="text-sm font-medium">Тихие часы</p>
              <p className="text-xs text-text-muted">
                Не присылать уведомления в указанный период
              </p>
            </div>
          </div>
          <Switch
            data-testid="quiet-hours-toggle"
            checked={formVisible}
            onCheckedChange={handleQuietHoursToggle}
          />
        </div>

        {formVisible && (
          <div className="border-t px-4 py-3 space-y-3">
            <div className="flex items-end gap-3">
              <label htmlFor="quiet-hours-start" className="flex flex-col flex-1 text-xs text-text-muted">
                Начало
                <input
                  id="quiet-hours-start"
                  type="time"
                  aria-label="Начало тихих часов"
                  data-testid="quiet-hours-start"
                  value={draftStart}
                  onChange={(e) => setDraftStart(e.target.value)}
                  className="mt-1 rounded-md border px-2 py-1 text-sm font-mono"
                />
              </label>
              <label htmlFor="quiet-hours-end" className="flex flex-col flex-1 text-xs text-text-muted">
                Конец
                <input
                  id="quiet-hours-end"
                  type="time"
                  aria-label="Конец тихих часов"
                  data-testid="quiet-hours-end"
                  value={draftEnd}
                  onChange={(e) => setDraftEnd(e.target.value)}
                  className="mt-1 rounded-md border px-2 py-1 text-sm font-mono"
                />
              </label>
            </div>
            <label htmlFor="quiet-hours-tz" className="flex flex-col text-xs text-text-muted">
              Часовой пояс
              <input
                id="quiet-hours-tz"
                type="text"
                aria-label="Часовой пояс тихих часов"
                data-testid="quiet-hours-tz"
                value={draftTz}
                onChange={(e) => setDraftTz(e.target.value)}
                placeholder="Europe/Moscow"
                className="mt-1 rounded-md border px-2 py-1 text-sm font-mono"
              />
            </label>
            <button
              type="button"
              onClick={handleSaveQuietHours}
              className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Сохранить тихие часы
            </button>

            {/* Stage 5 — Non-suppressible floor disclosure. Required by the
                plan's UX contract: users must know what quiet-hours doesn't
                block (OTP codes, login alerts, booking confirmations). */}
            <div
              data-testid="quiet-hours-disclosure"
              className="flex items-start gap-2 rounded-md bg-state-warning/5 border border-state-warning/30 px-3 py-2 text-xs text-text-secondary"
            >
              <AlertCircle size={14} className="mt-0.5 shrink-0 text-state-warning" />
              <span>
                Тихие часы не блокируют коды подтверждения, оповещения о входе, изменения бронирований,
                напоминания о ваших записях и уведомления листа ожидания.
              </span>
            </div>
          </div>
        )}
      </Card>

      {/* Stage 5 — Категории */}
      <Card variant="flat" padding="none" className="divide-y">
        <div className="px-4 py-2">
          <p className="text-xs font-medium text-text-muted uppercase tracking-wider">Категории</p>
        </div>
        {CATEGORY_ORDER.map((category) => {
          const labelInfo = CATEGORY_LABELS[category]
          const enabled = prefs.categories[category] !== false
          return (
            <ChannelRow
              key={category}
              icon={<CalendarPlus size={16} className="text-text-muted" />}
              label={labelInfo.label}
              detail={labelInfo.detail}
              preference={{ enabled, available: true, editable: true, contactMasked: null }}
              onToggle={(v) => handleCategoryToggle(category, v)}
            />
          )
        })}
      </Card>
    </div>
  )
}
