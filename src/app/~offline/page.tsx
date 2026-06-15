'use client'

import { WifiOff, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

export default function OfflinePage() {
  return (
    <div data-testid="offline-page" className="flex flex-col items-center justify-center px-4 py-16 text-center gap-4 min-h-[60dvh]">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-tinted">
        <WifiOff size={32} className="text-text-muted" />
      </div>
      <div className="space-y-1">
        <h1 className="text-xl font-bold">Нет подключения</h1>
        <p role="status" className="text-text-muted text-sm max-w-xs">
          Проверьте интернет-соединение и попробуйте снова
        </p>
      </div>
      <div className="flex gap-2">
        <Button onClick={() => window.location.reload()} className="gap-2 rounded-xl">
          <RefreshCw size={16} />
          Попробовать снова
        </Button>
        <Button variant="ghost" asChild>
          <Link href="/masters">На главную</Link>
        </Button>
      </div>
    </div>
  )
}
