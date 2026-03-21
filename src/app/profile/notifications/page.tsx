'use client'

import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useRouter } from 'next/navigation'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { NotificationPreferencesCard } from '@/components/shared/NotificationPreferencesCard'

export default function NotificationSettingsPage() {
  const isReady = useRequireAuth()
  const router = useRouter()

  if (!isReady) return null

  return (
    <div className="mx-auto max-w-lg px-4 pt-4 pb-6">
      <div className="mb-4 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => router.back()} className="shrink-0">
          <ArrowLeft size={18} />
        </Button>
        <h1 className="text-lg font-semibold">Уведомления</h1>
      </div>

      <p className="mb-4 text-sm text-muted-foreground">
        Выберите, как вы хотите получать уведомления о записях, напоминаниях и поддержке.
      </p>

      <NotificationPreferencesCard />
    </div>
  )
}
