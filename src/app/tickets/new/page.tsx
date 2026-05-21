'use client'

import { Suspense } from 'react'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { CreateTicketForm } from '@/components/shared/CreateTicketForm'
import { useRouter, useSearchParams } from 'next/navigation'
import type { TicketSource } from '@/types/api'

function NewTicketContent() {
  const auth = useRequireAuth()
  const router = useRouter()
  const params = useSearchParams()

  if (!auth) return null

  const bookingId = params.get('bookingId') ?? undefined
  const subject = params.get('subject') ?? undefined
  // F7 — allow-list validation. `searchParams.get('source')` returns a raw
  // string from URL; cast `as TicketSource` is a runtime no-op. Without
  // this guard an attacker (or just a malformed link) can push any string
  // through to CreateTicketForm, which then ships it to the backend and
  // either gets a 400 (best case) or pollutes the ticket-source aggregate
  // (worst case).
  const VALID_SOURCES: ReadonlySet<TicketSource> = new Set([
    'BOOKING_DETAIL', 'PROFILE', 'DIRECT',
  ])
  const rawSource = params.get('source')
  const source: TicketSource | undefined =
    rawSource != null && VALID_SOURCES.has(rawSource as TicketSource)
      ? (rawSource as TicketSource)
      : undefined

  return (
    <div className="mx-auto max-w-lg px-5 pt-8 pb-8 sm:px-8 space-y-4">
      <h1 className="text-xl font-bold">Новое обращение</h1>
      <CreateTicketForm
        bookingId={bookingId}
        bookingLabel={subject}
        source={source}
        onSuccess={() => router.push('/tickets')}
      />
    </div>
  )
}

export default function NewTicketPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg px-5 pt-8 pb-8 sm:px-8" />}>
      <NewTicketContent />
    </Suspense>
  )
}
