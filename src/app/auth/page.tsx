'use client'

import { Suspense, useState, useMemo, useRef, useEffect } from 'react'
import { useScrollIntoViewOnFocus } from '@/hooks/useScrollIntoViewOnFocus'
import { useRouter, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { AccountContext } from '@/lib/account-context'
import { useAuthStore } from '@/stores/auth'
import { useHostContext } from '@/hooks/useHostContext'
import { useTMA } from '@/hooks/useTelegramApp'
import { ensureTelegramLoggedIn } from '@/hooks/useTMAAutoLogin'
import { sanitizeReturnTo } from '@/lib/routes'
import type { HostContext } from '@/lib/routes'
import { useAuthFlow } from '@/hooks/useAuthFlow'
import { getDefaultRedirect } from './utils'
import {
  AuthIdentifierStep,
  AuthOtpStep,
  AuthTelegramOtpStep,
  AuthNameStep,
} from './steps'
import { MasterAuthPage } from '@/features/auth/MasterAuthPage'
import { AdminAuthPage } from '@/features/auth/AdminAuthPage'
import { SupportAuthPage } from '@/features/auth/SupportAuthPage'

function AuthInner() {
  const searchParams = useSearchParams()
  const ctx = useHostContext()
  const rawReturnTo = searchParams.get('returnTo')
  const rawFrom = searchParams.get('from')
  const returnTo = useMemo(() => {
    const defaultRedirect = getDefaultRedirect(ctx)
    // M1 fix: use 'client' whitelist for dev context (not undefined which skips whitelist)
    const hostForSanitize: Exclude<HostContext, 'dev'> =
      ctx !== 'dev' ? ctx as Exclude<HostContext, 'dev'> : 'client'
    return sanitizeReturnTo(
      rawReturnTo ?? rawFrom,
      defaultRedirect,
      hostForSanitize,
    )
  }, [rawReturnTo, rawFrom, ctx])

  // ── All hooks MUST be called before any conditional return (Rules of Hooks) ──
  const registrationContext: AccountContext = ctx === 'master' ? 'MASTER' as AccountContext : 'CLIENT'

  const { isTMA, rawInitData } = useTMA()
  const [tmaLoginFailed, setTmaLoginFailed] = useState(false)
  const tmaAttemptedRef = useRef(false)

  const router = useRouter()
  const { isAuthenticated } = useAuthStore()

  const cardRef = useRef<HTMLDivElement>(null)
  useScrollIntoViewOnFocus(cardRef)

  // ── useAuthFlow hook — manages all auth state & mutations ──────────────
  const flow = useAuthFlow({
    registrationContext,
    onComplete: () => {
      router.replace(returnTo)
      toast.success('Вы вошли!')
    },
  })

  // Subdomain-specific auth pages are rendered below; these hooks still need to be
  // declared unconditionally to satisfy the Rules of Hooks. They no-op for those
  // contexts via the guards inside.
  const isSubdomainCtx = ctx === 'master' || ctx === 'admin' || ctx === 'support'

  // ── TMA auto-login ──────────────────────────────────────────────────────

  useEffect(() => {
    if (isSubdomainCtx) return
    if (isTMA !== true || !rawInitData || tmaAttemptedRef.current) return
    if (isAuthenticated) return
    tmaAttemptedRef.current = true

    ensureTelegramLoggedIn(rawInitData).then((ok) => {
      if (ok) {
        router.replace(returnTo)
        toast.success('Вы вошли!')
      } else {
        setTmaLoginFailed(true)
        toast.error('Сессия Telegram устарела. Закройте и откройте Mini App заново', { duration: 8000 })
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTMA, rawInitData, isAuthenticated, isSubdomainCtx])

  useEffect(() => {
    if (isSubdomainCtx) return
    if (isAuthenticated && flow.step === 'identifier') router.replace(returnTo)
  }, [isAuthenticated, flow.step, returnTo, router, isSubdomainCtx])

  // ── Subdomain-specific self-contained auth pages ─────────────────────
  if (ctx === 'master') return <MasterAuthPage registrationContext="MASTER" returnTo={returnTo} />
  if (ctx === 'admin') return <AdminAuthPage returnTo={returnTo} />
  if (ctx === 'support') return <SupportAuthPage returnTo={returnTo} />

  // ── Client / Dev — standard auth flow below ─────────────────────────

  // ── TMA early returns ───────────────────────────────────────────────────

  if (isTMA === true && !isAuthenticated && !tmaLoginFailed) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-surface-base">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-text-muted">Входим...</p>
        </div>
      </div>
    )
  }

  if (isTMA === true && tmaLoginFailed && !isAuthenticated) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-surface-base px-4">
        <div className="w-full max-w-sm text-center space-y-4">
          <p className="text-lg font-semibold">Не удалось войти</p>
          <p className="text-sm text-text-muted">Сессия Telegram устарела. Закройте и откройте Mini App заново.</p>
          <Button
            className="w-full rounded-2xl h-12 text-base font-semibold"
            onClick={() => window.location.reload()}
          >
            Обновить
          </Button>
        </div>
      </div>
    )
  }

  // ── Main render ─────────────────────────────────────────────────────────

  const authSteps = (
    <>
      {flow.step === 'identifier' && (
        <AuthIdentifierStep
          viewModel={{ mode: flow.mode, ctx, loading: flow.loading, canSubmitOtp: flow.canSubmitOtp, phone: flow.phone, phoneReady: flow.phoneReady, emailForm: flow.emailForm, legalAcceptance: flow.legalAcceptance }}
          telegram={{ available: !isTMA, loading: flow.telegramLoading }}
          turnstile={{ token: null, onSuccess: flow.setTurnstileToken, onExpire: () => flow.setTurnstileToken(null) }}
          onModeSwitch={flow.switchMode}
          onSubmitPhone={flow.submitPhone}
          onSubmitEmail={flow.submitEmail}
          onStartTelegram={flow.startTelegramLogin}
          onPhoneChange={flow.setPhone}
          onPhoneReady={flow.setPhoneReady}
          onLegalAcceptanceChange={flow.setLegalAcceptance}
          onBack={() => router.replace(returnTo)}
        />
      )}
      {flow.step === 'otp' && (
        <AuthOtpStep identifier={flow.identifier} otpForm={flow.otpForm} loading={flow.loading} onSubmit={flow.submitOtp} onBack={flow.handleOtpBack} />
      )}
      {flow.step === 'telegram-otp' && (
        <AuthTelegramOtpStep otpForm={flow.otpForm} loading={flow.loading} onSubmit={flow.submitTelegramOtp} onBack={flow.handleOtpBack} />
      )}
      {flow.step === 'name' && (
        <AuthNameStep
          name={flow.nameValue}
          loading={flow.loading}
          demographics={flow.demographics}
          onNameChange={flow.setNameValue}
          onDemographicsChange={flow.setDemographics}
          onSubmit={flow.submitName}
        />
      )}
    </>
  )

  // ── Client / Dev — standard light theme (master/admin/support early-returned above) ──

  return (
    <div className="fixed inset-0 overflow-y-auto bg-surface-base">
      <div className="flex min-h-full items-center justify-center px-4 pt-[calc(1rem+var(--sai-top))] pb-[calc(1rem+var(--sai-bottom))]">
        <div className="w-full max-w-sm">
          <div ref={cardRef} className="rounded-3xl bg-white border shadow-xl p-7 space-y-5">
            {authSteps}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AuthPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-surface-base" />}>
      <AuthInner />
    </Suspense>
  )
}
