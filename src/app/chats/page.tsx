'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { ChatInboxList } from '@/components/shared/ChatInboxList'
import { Skeleton } from '@/components/ui/skeleton'

// Reads `?thread=` (deep-link from a CHAT_THREAD notification) → forces this Suspense boundary.
function ChatsPageInner() {
  const openThreadId = useSearchParams().get('thread')
  return <ChatInboxList openThreadId={openThreadId} />
}

// Inbox skeleton — mirrors ChatInboxList (search + filter tabs + rows). Shown
// while auth resolves and as the Suspense fallback so navigation never paints
// blank (previously `return null` + `fallback={null}` → double blank flash).
function ChatsInboxSkeleton() {
  return (
    <>
      <Skeleton className="mb-2 h-10 w-full rounded-xl" />
      <div className="mb-2 flex gap-1.5">
        <Skeleton className="h-7 w-14 rounded-full" />
        <Skeleton className="h-7 w-28 rounded-full" />
        <Skeleton className="h-7 w-16 rounded-full" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 py-3">
            <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48" />
            </div>
            <Skeleton className="h-3 w-10 shrink-0" />
          </div>
        ))}
      </div>
    </>
  )
}

export default function ChatsPage() {
  const isReady = useRequireAuth()

  // Auth gate: render the page skeleton (not blank) while auth resolves. The
  // auth side effect (open sheet / redirect) lives in useRequireAuth and runs
  // every render regardless — only the rendered output changes here.
  if (!isReady) {
    return (
      <div className="mx-auto max-w-2xl px-3 pt-8 pb-8 sm:px-6">
        <h1 className="mb-4 px-1 font-display text-2xl font-semibold text-foreground">Чаты</h1>
        <ChatsInboxSkeleton />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-3 pt-8 pb-8 sm:px-6">
      <h1 className="mb-4 px-1 font-display text-2xl font-semibold text-foreground">Чаты</h1>
      <Suspense fallback={<ChatsInboxSkeleton />}>
        <ChatsPageInner />
      </Suspense>
    </div>
  )
}
