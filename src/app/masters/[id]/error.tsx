'use client'

import { useEffect } from 'react'
import { ErrorState } from '@/components/shared/ErrorState'
import { track } from '@/lib/analytics'

export default function MasterProfileError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { track('error_boundary', { digest: error.digest, route: 'master-profile' }) }, [error])
  return <ErrorState retryAction={reset} homeHref="/masters" homeLabel="К каталогу" digest={error.digest} />
}
