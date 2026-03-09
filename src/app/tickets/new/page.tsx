'use client'

import { useRequireAuth } from '@/hooks/useRequireAuth'
import { CreateTicketForm } from '@/components/shared/CreateTicketForm'
import { useRouter, useSearchParams } from 'next/navigation'
import type { TicketSource } from '@/types/api'

export default function NewTicketPage() {
  const auth = useRequireAuth()
  const router = useRouter()
  const params = useSearchParams()

  if (!auth) return null

  const bookingId = params.get('bookingId') ?? undefined
  const subject = params.get('subject') ?? undefined
  const source = (params.get('source') as TicketSource) ?? undefined

  return (
    <div className="mx-auto max-w-lg px-4 pt-4 space-y-4">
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
