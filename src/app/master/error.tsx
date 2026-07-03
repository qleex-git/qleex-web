'use client'

import { useEffect } from 'react'
import { ErrorState } from '@/components/shared/ErrorState'
import { track } from '@/lib/analytics'

export default function MasterCabinetError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { track('error_boundary', { digest: error.digest, route: 'master-cabinet' }) }, [error])
  return <ErrorState retryAction={reset} homeHref="/master/dashboard" homeLabel="Дашборд" digest={error.digest} />
}
