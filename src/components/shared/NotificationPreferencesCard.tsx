'use client'

import { Send, Mail, MessageSquare, Bell, CalendarPlus } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { useNotificationPreferences, useUpdateNotificationPreferences } from '@/hooks/useNotificationPreferences'
import { usePushSubscription } from '@/hooks/usePushSubscription'
import type { ChannelPreference } from '@/types/api'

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
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
          {icon}
        </div>
        <div>
          <p className="text-sm font-medium">{label}</p>
          {detail && <p className="text-xs text-muted-foreground">{detail}</p>}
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

export function NotificationPreferencesCard() {
  const { data: prefs, isLoading } = useNotificationPreferences()
  const { mutate: updatePrefs } = useUpdateNotificationPreferences()
  const { permission, isSubscribed, subscribePush } = usePushSubscription()

  if (isLoading || !prefs) {
    return (
      <div className="rounded-2xl border bg-card divide-y">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between px-4 py-3">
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
      </div>
    )
  }

  function handlePushToggle(value: boolean) {
    if (value && !isSubscribed) {
      subscribePush()
      return
    }
    updatePrefs({ push: value })
  }

  const pushDetail = isSubscribed ? 'Этот браузер' : 'Не включены'
  const pushTooltip = permission === 'denied' ? 'Разрешите уведомления в настройках браузера' : undefined

  return (
    <div className="rounded-2xl border bg-card divide-y">
      <ChannelRow
        icon={<Send size={16} className="text-muted-foreground" />}
        label="Telegram"
        preference={prefs.telegram}
        onToggle={() => {}}
        disabled
      />
      <ChannelRow
        icon={<Mail size={16} className="text-muted-foreground" />}
        label="Email"
        detail={prefs.email.contactMasked}
        preference={prefs.email}
        onToggle={(v) => updatePrefs({ email: v })}
      />
      <ChannelRow
        icon={<MessageSquare size={16} className="text-muted-foreground" />}
        label="SMS"
        detail={prefs.sms.contactMasked}
        preference={prefs.sms}
        onToggle={(v) => updatePrefs({ sms: v })}
      />
      <ChannelRow
        icon={<Bell size={16} className="text-muted-foreground" />}
        label="Push"
        detail={pushDetail}
        preference={prefs.push}
        onToggle={handlePushToggle}
        disabled={permission === 'denied'}
        tooltip={pushTooltip}
      />
      <div className="px-4 py-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Категории</p>
      </div>
      <ChannelRow
        icon={<CalendarPlus size={16} className="text-muted-foreground" />}
        label="Напоминания о записи"
        detail="Когда пора записаться снова"
        preference={{ enabled: prefs.rebookReminders, available: true, editable: true, contactMasked: null }}
        onToggle={(v) => updatePrefs({ rebookReminders: v })}
      />
    </div>
  )
}
