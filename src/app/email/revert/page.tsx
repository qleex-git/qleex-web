'use client'

import { Suspense, useState, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import axios from 'axios'
import { emailApi } from '@/lib/api/email'
import { extractErrorCode } from '@/lib/api-error'

/**
 * Public confirm page for the email-revert flow. Reachable from the
 * "это не я" link in the change-alert email sent to the OLD inbox after a
 * successful change-confirm.
 *
 * Why a client-rendered page that POSTs (and not just an instant-revert
 * server route): mailbox security scanners (Gmail Safe Links / Microsoft
 * ATP / corporate proxies) silently GET every link in incoming email.
 * If the route consumed the single-use token on GET, the scanner would
 * eat the user's only revert chance. This page renders on GET, the
 * irreversible POST fires only when the user clicks the button.
 *
 * Backend single-use guarantee lives in `PendingEmailChangeRepository.
 * consumeRevertAtomic` (UPDATE-RETURNING). Second click returns
 * `RevertOutcome.Expired` → we surface a "уже отменено" message instead
 * of an error.
 *
 * No auth required — the HMAC-signed token IS the auth, scoped to
 * (pendingId, expiresAt, nonce) and verified server-side.
 */
type Status = 'idle' | 'loading' | 'success' | 'expired' | 'invalid' | 'error'

/**
 * Suspense wrapper — Next.js 15+ build fails on `useSearchParams()` without
 * one (URL state isn't known until client-side hydration completes). The
 * fallback matches the page's first-paint shell so the skeleton-to-content
 * transition is silent.
 */
export default function EmailRevertPage() {
  return (
    <Suspense fallback={<Layout><Title>Загрузка…</Title></Layout>}>
      <EmailRevertPageInner />
    </Suspense>
  )
}

function EmailRevertPageInner() {
  const params = useSearchParams()
  const token = params.get('token') ?? ''
  const [status, setStatus] = useState<Status>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function handleRevert() {
    if (!token) {
      setStatus('invalid')
      return
    }
    setStatus('loading')
    try {
      await emailApi.executeRevert(token)
      setStatus('success')
    } catch (err) {
      // 410 / 409 / 400 from the backend are all "token can't be consumed".
      // Map by errorCode where possible; transport errors fall through to
      // generic "error" with retry CTA.
      //
      // Wave 6 part 4 — extractErrorCode handles both ApiError (envelope
      // guard on) and AxiosError (legacy / network).
      const code = extractErrorCode(err)
      if (code === 'EMAIL_REVERT_EXPIRED') {
        setStatus('expired')
        return
      }
      if (code === 'EMAIL_REVERT_INVALID_TOKEN') {
        setStatus('invalid')
        return
      }
      if (axios.isAxiosError(err)) {
        // Backend's legacy `.error` field — only present in the AxiosError
        // path (envelope guard doesn't carry it through the ApiError).
        setErrorMessage(err.response?.data?.error ?? null)
      }
      setStatus('error')
    }
  }

  if (!token) {
    return (
      <Layout>
        <Title>Ссылка некорректна</Title>
        <Body>В ссылке нет токена отмены. Если вы пришли по письму, попробуйте открыть ссылку ещё раз.</Body>
      </Layout>
    )
  }

  if (status === 'success') {
    return (
      <Layout>
        <Title>Email возвращён</Title>
        <Body>Мы вернули прежний email на вашем аккаунте. Если это были не вы — обратитесь в поддержку.</Body>
      </Layout>
    )
  }

  if (status === 'expired') {
    return (
      <Layout>
        <Title>Окно отмены закрыто</Title>
        <Body>Ссылка отмены работает 24 часа после смены. Если это были не вы — обратитесь в поддержку.</Body>
      </Layout>
    )
  }

  if (status === 'invalid') {
    return (
      <Layout>
        <Title>Ссылка недействительна</Title>
        <Body>Ссылка отмены повреждена или уже была использована. Если это были не вы — обратитесь в поддержку.</Body>
      </Layout>
    )
  }

  return (
    <Layout>
      <Title>Отменить смену email?</Title>
      <Body>
        Кто-то изменил email на вашем аккаунте. Если это были не вы — нажмите «Отменить смену»
        ниже и мы вернём прежний адрес. Если это были вы и всё хорошо — просто закройте эту страницу.
      </Body>
      {status === 'error' && (
        <p className="text-sm text-state-error" role="alert">
          {errorMessage ?? 'Не удалось отменить смену. Попробуйте ещё раз через минуту.'}
        </p>
      )}
      <button
        type="button"
        onClick={handleRevert}
        disabled={status === 'loading'}
        data-testid="email-revert-confirm"
        className="w-full rounded-full bg-primary py-3 text-base font-semibold text-white transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === 'loading' ? 'Отменяем…' : 'Отменить смену'}
      </button>
    </Layout>
  )
}

function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-5 py-12 sm:py-20">
      {/*
        aria-live="polite" so screen readers announce status transitions
        (idle → success / expired / invalid / error) as the user clicks the
        revert button — the visible UI replaces the heading + body in-place
        without moving focus, so without aria-live the change is silent.
      */}
      <div
        className="space-y-5 rounded-2xl border border-border-rest bg-white p-6 shadow-[var(--shadow-elevated)]"
        aria-live="polite"
      >
        {children}
      </div>
    </div>
  )
}

function Title({ children }: { children: ReactNode }) {
  return <h1 className="font-display text-xl font-semibold text-foreground">{children}</h1>
}

function Body({ children }: { children: ReactNode }) {
  return <p className="text-sm text-text-secondary">{children}</p>
}
