'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  useIdentities,
  useRequestConnectNonce,
  useConnectGoogleIdentity,
  useConnectAppleIdentity,
  useConnectTelegramIdentity,
  useDisconnectIdentity,
} from '@/hooks/useIdentityManagement'
import { useStepUp } from '@/hooks/useStepUp'
import { StepUpModal } from '@/components/auth/StepUpModal'
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton'
import { AppleSignInButton } from '@/components/auth/AppleSignInButton'
import { isOAuthIdentityConnectEnabled } from '@/lib/features'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import type { ProviderName } from '@/lib/api/identities'
import { preOpenPopup, redirectPopup, closePopup } from '@/lib/popup-redirect'
import { toast } from 'sonner'

/**
 * Stage-4 Connected accounts section for /profile/security. Wraps the
 * three SDK / link flows and the disconnect handler with the shared
 * step-up modal.
 *
 * Visible only when [isIdentityManagementEnabled] is true — the parent
 * page is responsible for that flag check; this component assumes the
 * flag is on.
 */
export function ConnectedAccountsSection() {
  const identities = useIdentities()
  const requestNonce = useRequestConnectNonce()
  const connectGoogle = useConnectGoogleIdentity()
  const connectApple = useConnectAppleIdentity()
  const connectTelegram = useConnectTelegramIdentity()
  const disconnect = useDisconnectIdentity()
  const stepUp = useStepUp()

  // Connect-nonce state — refreshed each time the user clicks "Подключить
  // Google" / "Подключить Apple" inside the step-up flow.
  const [connectingProvider, setConnectingProvider] = useState<'GOOGLE' | 'APPLE' | null>(null)
  const [pendingNonce, setPendingNonce] = useState<string | null>(null)
  const tgPollRef = useRef<{ stop: () => void } | null>(null)
  // Stage 4 review S-M1 — surface the specific action in the step-up modal
  // (prevents social-engineering / phishing where a victim doesn't realise
  // what they're authorising). Updated synchronously with runWithStepUp.
  const [stepUpLabel, setStepUpLabel] = useState<string>('')
  // Phase A2 — confirm-dialog target. null = closed.
  const [disconnectTarget, setDisconnectTarget] = useState<ProviderName | null>(null)

  // Clean up poll on unmount (Stage-3 review reminder: cancel timers).
  useEffect(() => () => { tgPollRef.current?.stop() }, [])

  function handleDisconnect(provider: ProviderName) {
    setDisconnectTarget(provider)
  }

  function performDisconnect() {
    const provider = disconnectTarget
    if (!provider) return
    setStepUpLabel(`Отключить ${providerLabel(provider)}`)
    setDisconnectTarget(null)
    stepUp.runWithStepUp(async () => {
      await disconnect.mutateAsync({ provider })
      toast.success(`${providerLabel(provider)} отключён`)
    })
  }

  async function handleConnectGoogleClick() {
    setStepUpLabel('Привязать Google')
    stepUp.runWithStepUp(async () => {
      try {
        const nonce = await requestNonce.mutateAsync()
        setPendingNonce(nonce)
        setConnectingProvider('GOOGLE')
      } catch {
        // toast already fired by hook
      }
    })
  }

  async function handleConnectAppleClick() {
    setStepUpLabel('Привязать Apple')
    stepUp.runWithStepUp(async () => {
      try {
        const nonce = await requestNonce.mutateAsync()
        setPendingNonce(nonce)
        setConnectingProvider('APPLE')
      } catch {
        // toast already fired by hook
      }
    })
  }

  async function handleConnectTelegramClick() {
    // Pre-open a placeholder tab SYNCHRONOUSLY at click time to preserve
    // the user-gesture context. Without this, window.open called inside
    // the runWithStepUp callback (which runs after step-up OTP modal
    // resolves, deeply nested behind await mutateAsync) is treated as
    // an automated popup and silently blocked — the "magic link doesn't
    // open" bug the user reported. See popup-redirect.ts for details.
    const popup = preOpenPopup('Подготавливаем ссылку Telegram…')
    if (popup === null) {
      toast.error('Браузер заблокировал всплывающее окно. Разрешите всплывающие окна для qleex.com')
      return
    }
    setStepUpLabel('Привязать Telegram')
    stepUp.runWithStepUp(
      async () => {
        try {
          const res = await connectTelegram.mutateAsync()
          const intent = res.data.data
          if (!intent) {
            closePopup(popup)
            toast.error('Не удалось получить ссылку Telegram')
            return
          }
          redirectPopup(popup, intent.deepLink)
          toast.success('Откройте Telegram и нажмите Start')
          startTelegramPoll()
        } catch {
          // Hook's onError already toasted. Clean up the blank tab so the
          // user isn't left staring at "Подготавливаем ссылку…".
          closePopup(popup)
        }
      },
      { onCancel: () => closePopup(popup) },
    )
  }

  // Stage 4 review T-M2 — extract refetch reference (stable identity from
  // React Query) so this callback isn't recreated every render. Previously
  // `[identities]` (the full useQuery return object) was the dep — that
  // object changes on every render (different isFetching, etc.) making
  // startTelegramPoll unstable. Today this doesn't surface as a bug
  // (poll is only started on user action), but a future useEffect
  // depending on it would infinite-loop.
  const refetchIdentities = identities.refetch
  const startTelegramPoll = useCallback(() => {
    tgPollRef.current?.stop()
    const startedAt = Date.now()
    let cancelled = false
    const tick = async () => {
      if (cancelled) return
      if (Date.now() - startedAt > 90_000) {
        tgPollRef.current = null
        return
      }
      const refreshed = await refetchIdentities()
      const hasTg = refreshed.data?.identities.some((i) => i.provider === 'TELEGRAM')
      if (hasTg) {
        toast.success('Telegram подключён')
        tgPollRef.current = null
        return
      }
      setTimeout(tick, 2000)
    }
    tgPollRef.current = { stop: () => { cancelled = true } }
    void tick()
  }, [refetchIdentities])

  // SDK callback handlers — fire the connect mutation with id_token + nonce
  // (the nonce we captured before opening the picker).
  //
  // Stage 4 review T-M1 — useCallback so GoogleSignInButton / AppleSignInButton's
  // useEffect (which depends on `onCredential`) doesn't re-init the SDK on
  // every parent render. Repeated GIS.initialize() calls on the same client_id
  // are undocumented behaviour and could reset in-flight pickers.
  const handleGoogleCredential = useCallback((idToken: string) => {
    if (!pendingNonce) return
    void connectGoogle.mutateAsync({ idToken, nonce: pendingNonce })
      .then(() => toast.success('Google подключён'))
      .finally(() => {
        setConnectingProvider(null)
        setPendingNonce(null)
      })
  }, [pendingNonce, connectGoogle])

  const handleAppleCredential = useCallback((idToken: string) => {
    if (!pendingNonce) return
    void connectApple.mutateAsync({ idToken, nonce: pendingNonce })
      .then(() => toast.success('Apple подключён'))
      .finally(() => {
        setConnectingProvider(null)
        setPendingNonce(null)
      })
  }, [pendingNonce, connectApple])

  if (identities.isLoading) {
    return (
      <section
        data-testid="connected-accounts-section"
        className="mt-4 rounded-2xl border border-border-rest bg-white p-5"
      >
        <div className="h-6 w-48 motion-shimmer rounded-md" />
      </section>
    )
  }

  const list = identities.data?.identities ?? []
  const byProvider = new Map(list.map((i) => [i.provider, i]))
  // 2026-05-27 product decision — only Telegram is exposed for now;
  // Google + Apple rows are intentionally hidden via
  // `isOAuthIdentityConnectEnabled()`. The SDK buttons + scripts also
  // skip loading. See memory/identity-management-fe-hidden.md.
  const visibleProviders: ProviderName[] = isOAuthIdentityConnectEnabled()
    ? ['GOOGLE', 'APPLE', 'TELEGRAM']
    : ['TELEGRAM']

  return (
    <>
      <section
        data-testid="connected-accounts-section"
        className="mt-4 rounded-2xl border border-border-rest bg-white p-5"
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-tinted text-primary">
            <Link2 size={18} />
          </div>
          <div>
            <h2 className="font-medium text-foreground">Подключённые сервисы</h2>
            <p className="text-sm text-text-secondary">
              Дополнительные способы входа в аккаунт
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {visibleProviders.map((provider) => {
            const identity = byProvider.get(provider)
            const isConnected = identity != null
            return (
              <div
                key={provider}
                className="flex items-center justify-between rounded-xl border border-border-rest p-3"
                data-testid={`identity-row-${provider.toLowerCase()}`}
              >
                <div className="flex flex-col">
                  <span className="font-medium">{providerLabel(provider)}</span>
                  {isConnected && (
                    <span className="text-xs text-text-secondary font-mono">
                      {identity!.maskedSubject}
                    </span>
                  )}
                </div>
                {isConnected ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDisconnect(provider)}
                    disabled={!identity!.canDisconnect || disconnect.isPending}
                    title={
                      identity!.cannotDisconnectReason === 'LAST_REMAINING'
                        ? 'Это единственный способ входа — нельзя отключить'
                        : undefined
                    }
                    data-testid={`identity-disconnect-${provider.toLowerCase()}`}
                  >
                    <Trash2 size={14} className="mr-1" />
                    Отключить
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={
                      provider === 'GOOGLE' ? handleConnectGoogleClick :
                      provider === 'APPLE' ? handleConnectAppleClick :
                      handleConnectTelegramClick
                    }
                    // Iter-6 review HIGH-2 — disable while ANY step-up modal is
                    // open or any of the 3 connect mutations is in-flight, so
                    // a rapid double-click can't open a zombie blank popup
                    // (preOpenPopup fires synchronously before runWithStepUp,
                    // and the second runWithStepUp call overwrites the pending
                    // entry — first popup's onCancel never fires).
                    disabled={
                      stepUp.modalOpen ||
                      connectGoogle.isPending ||
                      connectApple.isPending ||
                      connectTelegram.isPending
                    }
                    data-testid={`identity-connect-${provider.toLowerCase()}`}
                  >
                    Подключить
                  </Button>
                )}
              </div>
            )
          })}
        </div>

        {/* SDK button rendered inside the section when a connect flow is in
            progress. Renders below the row list so the user sees the
            Google/Apple picker right where they clicked. */}
        {connectingProvider === 'GOOGLE' && pendingNonce && (
          <div className="mt-4 flex justify-center">
            <GoogleSignInButton intent="connect" nonce={pendingNonce} onCredential={handleGoogleCredential} />
          </div>
        )}
        {connectingProvider === 'APPLE' && pendingNonce && (
          <div className="mt-4">
            <AppleSignInButton intent="connect" nonce={pendingNonce} onCredential={handleAppleCredential} />
          </div>
        )}
      </section>

      <StepUpModal
        open={stepUp.modalOpen}
        onOpenChange={stepUp.setModalOpen}
        onPassed={stepUp.handlePassed}
        actionLabel={stepUpLabel}
      />

      <ConfirmDestructiveDialog
        open={disconnectTarget !== null}
        onOpenChange={(open) => { if (!open) setDisconnectTarget(null) }}
        title={
          disconnectTarget != null
            ? `Отключить вход через ${providerLabel(disconnectTarget)}?`
            : ''
        }
        description="Для подтверждения потребуется код из SMS или email."
        confirmLabel="Отключить"
        pending={disconnect.isPending}
        onConfirm={performDisconnect}
        testId="identity-disconnect-confirm"
      />
    </>
  )
}

function providerLabel(p: ProviderName): string {
  switch (p) {
    case 'GOOGLE': return 'Google'
    case 'APPLE': return 'Apple'
    case 'TELEGRAM': return 'Telegram'
    case 'EMAIL': return 'Email'
    case 'PHONE': return 'Телефон'
  }
}
