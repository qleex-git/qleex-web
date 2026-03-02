'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { track } from '@/lib/analytics'

export default function MasterProfileError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
    track('error_boundary', { digest: error.digest, route: 'master-profile' })
  }, [error])

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center gap-3">
      <p className="text-muted-foreground">Не удалось загрузить профиль мастера</p>
      {error.digest && (
        <p className="text-xs text-muted-foreground/60 font-mono">Код: {error.digest}</p>
      )}
      <div className="flex gap-2">
        <Button variant="outline" onClick={reset}>Попробовать снова</Button>
        <Button variant="ghost" asChild><Link href="/masters">К мастерам</Link></Button>
      </div>
    </div>
  )
}
