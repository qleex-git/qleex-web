'use client'

import { useEffect } from 'react'
import { ErrorState } from '@/components/shared/ErrorState'
import { track } from '@/lib/analytics'

export default function BookingsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { track('error_boundary', { digest: error.digest, route: 'bookings' }) }, [error])
  return <ErrorState retryAction={reset} homeHref="/bookings" homeLabel="Мои записи" digest={error.digest} />
}
