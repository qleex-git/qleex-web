'use client'

import { NotificationPreferencesCard } from '@/components/shared/NotificationPreferencesCard'

/** Уведомления tab — channels, opt-out categories, quiet hours, browser push. */
export default function MasterNotificationsTab() {
  return (
    <div className="max-w-2xl space-y-4">
      <p className="text-[13px] text-muted-foreground">
        Включите push, чтобы не пропустить новую запись или сообщение от клиента.
      </p>
      <NotificationPreferencesCard />
    </div>
  )
}
