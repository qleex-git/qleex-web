'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthFlow } from '@/hooks/useAuthFlow'
import { useHostContext } from '@/hooks/useHostContext'
import { isMagicLinkEnabled } from '@/lib/features'
import { sanitizeReturnTo } from '@/lib/routes'
import { AuthConsentStep, AuthNameStep } from '@/components/auth/steps'
import { Button } from '@/components/ui/button'
import type { AccountContext } from '@/lib/account-context'

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      {children}
    </main>
  )
}

/**
 * Magic-link landing (`/auth/magic#token=…`).
 *
 * The token is a single-use credential delivered in the URL **fragment**, so it
 * never reaches the server / access logs. We read it on mount, then immediately
 * `history.replaceState` to drop it from the address bar + history. Verify is an
 * **explicit user action** (a button) — never an auto-POST — so email-security
 * link-scanners (SafeLinks/Proofpoint) that fetch the URL can't burn the
 * single-use token before the human clicks.
 *
 * Outcomes reuse the auth-sheet flow: authenticated → redirect; new user →
 * name step; registration_pending → consent step.
 */
export default function MagicLinkPage() {
  const router = useRouter()
  const ctx = useHostContext()
  const enabled = isMagicLinkEnabled()
  // Magic-link is CLIENT/MASTER only (the backend 404s admin/support too).
  const allowedHost = ctx === 'client' || ctx === 'master' || ctx === 'dev'
  const registrationContext: AccountContext = ctx === 'master' ? 'MASTER' : 'CLIENT'

  const [token, setToken] = useState<string | null>(null)
  const [hashRead, setHashRead] = useState(false)
  const [returnTo, setReturnTo] = useState('/')
  const [phase, setPhase] = useState<'idle' | 'verifying' | 'error'>('idle')

  const flow = useAuthFlow({
    registrationContext,
    onComplete: () => router.replace(returnTo),
  })

  useEffect(() => {
    // One-time mount sync of the client-only URL fragment → state. No SSR-safe
    // render-time alternative: window is absent on the server, and a useState
    // initializer reading window would cause a hydration mismatch.
    /* eslint-disable react-hooks/set-state-in-effect */
    if (typeof window === 'undefined') return
    const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
    const t = new URLSearchParams(hash).get('token')
    const rt = new URLSearchParams(window.location.search).get('returnTo')
    // Full prefix/scheme/host-context validation — a bare `startsWith('/')` still
    // admits `/\evil.com`, payment paths, and cross-context targets (open redirect).
    setReturnTo(sanitizeReturnTo(rt, '/', ctx === 'master' ? 'master' : 'client'))
    if (t) {
      setToken(t)
      // Strip the fragment (and any query) from the address bar + history entry.
      window.history.replaceState(null, '', window.location.pathname)
    }
    setHashRead(true)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [ctx])

  async function confirm() {
    if (!token) return
    setPhase('verifying')
    try {
      await flow.verifyMagicLinkToken(token)
    } catch {
      setPhase('error')
    }
  }

  if (!enabled || !allowedHost) {
    return (
      <Centered>
        <h1 className="text-xl font-semibold">Вход по ссылке недоступен</h1>
        <Button onClick={() => router.replace('/auth')}>Войти другим способом</Button>
      </Centered>
    )
  }

  if (flow.step === 'consent') {
    return (
      <Centered>
        <AuthConsentStep
          legalAcceptance={flow.legalAcceptance}
          birthDate={flow.demographics.birthDate}
          loading={flow.loading}
          onLegalAcceptanceChange={flow.setLegalAcceptance}
          onBirthDateChange={flow.setBirthDate}
          onSubmit={flow.submitConsent}
          onBack={() => router.replace('/auth')}
        />
      </Centered>
    )
  }

  if (flow.step === 'name') {
    return (
      <Centered>
        <AuthNameStep
          name={flow.nameValue}
          loading={flow.loading}
          demographics={flow.demographics}
          onNameChange={flow.setNameValue}
          onDemographicsChange={flow.setDemographics}
          onSubmit={flow.submitName}
        />
      </Centered>
    )
  }

  if (!hashRead) {
    return <Centered><p className="text-muted-foreground">Загрузка…</p></Centered>
  }

  if (phase === 'error' || !token) {
    return (
      <Centered>
        <h1 className="text-xl font-semibold">Ссылка устарела</h1>
        <p className="text-muted-foreground">
          Ссылка недействительна или уже использована. Запросите новую.
        </p>
        <Button onClick={() => router.replace('/auth')}>Запросить новую ссылку</Button>
      </Centered>
    )
  }

  return (
    <Centered>
      <h1 className="text-xl font-semibold">Подтвердите вход</h1>
      <p className="text-muted-foreground">Нажмите кнопку, чтобы завершить вход в Qleex.</p>
      <Button onClick={confirm} disabled={flow.loading || phase === 'verifying'}>
        {phase === 'verifying' || flow.loading ? 'Входим…' : 'Подтвердить вход'}
      </Button>
    </Centered>
  )
}
