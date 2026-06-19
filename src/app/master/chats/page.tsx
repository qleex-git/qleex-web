'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { ChatInboxList } from '@/components/shared/ChatInboxList'

export default function MasterChatsPage() {
  const isReady = useRequireAuth()
  if (!isReady) return null

  return (
    <div className="mx-auto max-w-2xl px-3 pt-8 pb-8 sm:px-6">
      <h1 className="mb-4 px-1 font-display text-2xl font-semibold text-foreground">Чаты с клиентами</h1>
      <ChatInboxList />
    </div>
  )
}
