'use client'

import { useCallback, useState } from 'react'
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
import { isOAuthIdentityConnectEnabled, isTelegramAuthEnabled } from '@/lib/features'
import { ConfirmDestructiveDialog } from '@/components/shared/ConfirmDestructiveDialog'
import type { ProviderName } from '@/lib/api/identities'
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
  // Which provider rows can render at all (top-level FE switches). Computed
  // first so the identities query is skipped entirely when nothing is shown
  // (both flags off → the component returns null below).
  const oauthConnectOn = isOAuthIdentityConnectEnabled()
  const telegramOn = isTelegramAuthEnabled()
  const identities = useIdentities(oauthConnectOn || telegramOn)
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
  // Stage 4 review S-M1 — surface the specific action in the step-up modal
  // (prevents social-engineering / phishing where a victim doesn't realise
  // what they're authorising). Updated synchronously with runWithStepUp.
  const [stepUpLabel, setStepUpLabel] = useState<string>('')
  // Phase A2 — confirm-dialog target. null = closed.
  const [disconnectTarget, setDisconnectTarget] = useState<ProviderName | null>(null)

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
    // Same-tab redirect pattern (top-company convention — GitHub OAuth,
    // Slack OAuth, Discord Connect all use this for "connect external
    // service" flows). Browser does NOT popup-block window.location.href
    // assignments, regardless of how deep we are in async/await chains.
    //
    // The user navigates AWAY from /profile/security → to Telegram (via
    // t.me intermediate page or directly via tg:// protocol handler if
    // TG desktop is installed). After they press /start in the bot, the
    // chat is bound. They can use back-button to return to qleex.com;
    // session is preserved.
    //
    // Previous iterations tried preOpenPopup (synchronous-at-click new
    // tab + redirect after await) to preserve a "new tab" UX — but
    // browsers show a popup-blocker permission prompt even for the
    // synchronous open, which is worse UX than a silent same-tab
    // navigation. Reverted to redirect.
    setStepUpLabel('Привязать Telegram')
    stepUp.runWithStepUp(async () => {
      try {
        const res = await connectTelegram.mutateAsync()
        const intent = res.data.data
        if (!intent) {
          toast.error('Не удалось получить ссылку Telegram')
          return
        }
        // Open-redirect guard — defence-in-depth even though the BE
        // constructs the URL server-side from operator-controlled
        // TelegramBotProperties (not user input). Mirrors useAuthFlow
        // .startTelegramLogin. Iter-7 review HIGH-1.
        if (typeof intent.deepLink !== 'string' || !intent.deepLink.startsWith('https://t.me/')) {
          toast.error('Не удалось получить ссылку Telegram')
          return
        }
        // Same-tab redirect. No popup-blocker, no permission prompt,
        // no orphan tabs. Works on mobile (Telegram app intercepts
        // t.me links) AND desktop (browser navigates to t.me, page
        // hands off to Telegram desktop via tg:// or shows fallback).
        window.location.href = intent.deepLink
      } catch {
        // Hook's onError already toasted. Nothing to clean up — no
        // popup was opened.
      }
    })
  }

  // Identity-polling (was used after the popup-opened Telegram tab) is
  // no longer needed — same-tab redirect navigates the user away
  // entirely, and useIdentities will refresh on remount/focus when
  // they return. tgPollRef + startTelegramPoll dropped in the same-tab
  // redirect migration.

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
  // Provider rows are assembled from two top-level FE switches:
  //  - Google + Apple via `isOAuthIdentityConnectEnabled()` (hidden by
  //    the 2026-05-27 product decision; see memory/identity-management-fe-hidden.md);
  //  - Telegram via `isTelegramAuthEnabled()` (single switch that also
  //    hides the auth-modal login button + the home CTA).
  // When neither is enabled the section has nothing to show → render null.
  const visibleProviders: ProviderName[] = [
    ...(oauthConnectOn ? (['GOOGLE', 'APPLE'] as const) : []),
    ...(telegramOn ? (['TELEGRAM'] as const) : []),
  ]

  if (visibleProviders.length === 0) {
    return null
  }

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
                    // Iter-7 review HIGH — gate per-provider, not all-at-once.
                    // Previously ALL connect buttons disabled while ANY of
                    // the 3 mutations was in-flight; harmless today (only
                    // Telegram visible per identity-management-fe-hidden)
                    // but a latent bug once Google/Apple rows are re-enabled.
                    disabled={
                      provider === 'GOOGLE' ? connectGoogle.isPending :
                      provider === 'APPLE' ? connectApple.isPending :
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
