'use client'

import { NotificationPreferencesCard } from '@/components/shared/NotificationPreferencesCard'

/** Уведомления tab — channels, opt-out categories, quiet hours. */
export default function MasterNotificationsTab() {
  return (
    <div className="max-w-2xl space-y-4">
      <p className="text-[13px] text-muted-foreground">
        Выберите, как получать уведомления о новых записях и сообщениях от клиентов.
      </p>
      <NotificationPreferencesCard />
    </div>
  )
}
