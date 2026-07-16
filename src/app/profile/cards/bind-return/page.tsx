'use client'
import { Suspense, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { CheckCircle, XCircle, Loader2 } from 'lucide-react'
import { useBindingStatus } from '@/hooks/useCards'
import { useRequireAuth } from '@/hooks/useRequireAuth'
import { Button } from '@/components/ui/button'

function BindReturnContent() {
  useRequireAuth()
  const searchParams = useSearchParams()
  const router = useRouter()
  const intentId = searchParams.get('intentId')
  const { data: status } = useBindingStatus(intentId)

  useEffect(() => {
    if (status?.status === 'COMPLETED') {
      const timer = setTimeout(() => router.push('/profile/cards'), 2000)
      return () => clearTimeout(timer)
    }
  }, [status, router])

  if (!intentId) {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center px-4">
        <XCircle className="h-12 w-12 text-state-error" />
        <p className="font-medium">Некорректная ссылка</p>
        <Button onClick={() => router.push('/profile/cards')}>К картам</Button>
      </div>
    )
  }

  if (status?.status === 'COMPLETED') {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center px-4">
        <CheckCircle className="h-12 w-12 text-state-success" />
        <p className="font-medium">Карта добавлена</p>
        <p className="text-sm text-text-muted">Перенаправляем...</p>
      </div>
    )
  }

  if (status?.status === 'EXPIRED' || status?.status === 'FAILED') {
    return (
      <div className="flex flex-col items-center gap-4 py-20 text-center px-4">
        <XCircle className="h-12 w-12 text-state-error" />
        <p className="font-medium">Не удалось привязать карту</p>
        <p className="text-sm text-text-muted">Попробуйте ещё раз</p>
        <Button onClick={() => router.push('/profile/cards')}>К картам</Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-4 py-20 text-center px-4">
      <Loader2 className="h-12 w-12 animate-spin text-primary" />
      <p className="font-medium">Проверяем привязку карты...</p>
      <p className="text-sm text-text-muted">Это может занять несколько секунд</p>
    </div>
  )
}

export default function BindReturnPage() {
  return (
    <Suspense fallback={
      <div className="flex flex-col items-center gap-4 py-20 text-center px-4">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    }>
      <BindReturnContent />
    </Suspense>
  )
}
