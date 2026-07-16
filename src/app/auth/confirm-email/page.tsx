'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { authApi } from '@/lib/api'
import { extractError } from '@/app/auth/utils'
import { Button } from '@/components/ui/button'

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      {children}
    </main>
  )
}

type Phase = 'idle' | 'confirming' | 'done' | 'error'

/**
 * Staff invite confirm-email landing (`/auth/confirm-email#token=…`).
 *
 * The invite token is a single-use credential delivered in the URL **fragment**,
 * so it never reaches the server / access logs. We read it on mount, strip it
 * from the address bar, then require an explicit button click to confirm — so
 * email link-scanners can't burn the single-use token before the human clicks.
 * On success the staff member can sign in (their EMAIL identity is now verified).
 */
export default function StaffConfirmEmailPage() {
  const router = useRouter()
  const [token, setToken] = useState<string | null>(null)
  const [hashRead, setHashRead] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (typeof window === 'undefined') return
    const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
    const t = new URLSearchParams(hash).get('token')
    if (t) {
      setToken(t)
      window.history.replaceState(null, '', window.location.pathname)
    }
    setHashRead(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  async function confirm() {
    if (!token) return
    setPhase('confirming')
    try {
      await authApi.staffConfirmEmail(token)
      setPhase('done')
    } catch (err) {
      setErrorMsg(extractError(err, 'Не удалось подтвердить почту'))
      setPhase('error')
    }
  }

  if (!hashRead) {
    return <Centered><p className="text-muted-foreground">Загрузка…</p></Centered>
  }

  if (phase === 'done') {
    return (
      <Centered>
        <CheckCircle2 className="h-12 w-12 text-state-success" />
        <h1 className="text-xl font-semibold">Почта подтверждена</h1>
        <p className="text-muted-foreground">
          Теперь вы можете войти, используя email, временный пароль и код из письма.
        </p>
        <Button onClick={() => router.replace('/auth')}>Перейти ко входу</Button>
      </Centered>
    )
  }

  if (phase === 'error' || !token) {
    return (
      <Centered>
        <XCircle className="h-12 w-12 text-state-error" />
        <h1 className="text-xl font-semibold">Ссылка недействительна</h1>
        <p className="text-muted-foreground">
          {token ? errorMsg : 'Ссылка устарела или уже использована. Попросите администратора отправить приглашение повторно.'}
        </p>
        <Button onClick={() => router.replace('/auth')}>Ко входу</Button>
      </Centered>
    )
  }

  return (
    <Centered>
      <h1 className="text-xl font-semibold">Подтвердите почту</h1>
      <p className="text-muted-foreground">Нажмите кнопку, чтобы активировать ваш доступ сотрудника.</p>
      <Button onClick={confirm} disabled={phase === 'confirming'}>
        {phase === 'confirming' ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Подтверждаем…</> : 'Подтвердить почту'}
      </Button>
    </Centered>
  )
}
