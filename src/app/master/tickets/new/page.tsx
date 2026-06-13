'use client'

import { Suspense } from 'react'
import { CreateTicketForm } from '@/components/shared/CreateTicketForm'
import { useRouter, useSearchParams } from 'next/navigation'
import type { TicketSource } from '@/types/api'

const VALID_SOURCES: ReadonlySet<TicketSource> = new Set(['BOOKING_DETAIL', 'PROFILE', 'DIRECT'])

function NewMasterTicketContent() {
  const router = useRouter()
  const params = useSearchParams()

  const bookingId = params.get('bookingId') ?? undefined
  const subject = params.get('subject') ?? undefined
  // Allow-list the source param — a raw URL string must not reach the backend (F7).
  const rawSource = params.get('source')
  const source: TicketSource | undefined =
    rawSource != null && VALID_SOURCES.has(rawSource as TicketSource) ? (rawSource as TicketSource) : undefined

  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-xl font-bold">Новое обращение</h1>
      <CreateTicketForm
        bookingId={bookingId}
        bookingLabel={subject}
        source={source}
        onSuccess={() => router.push('/master/tickets')}
      />
    </div>
  )
}

export default function NewMasterTicketPage() {
  return (
    <Suspense fallback={<div className="max-w-lg" />}>
      <NewMasterTicketContent />
    </Suspense>
  )
}
