'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, KeyRound, Trash2, ShieldCheck } from 'lucide-react'
import { startRegistration } from '@simplewebauthn/browser'
import { mfaApi, type StaffCredential } from '@/lib/api/mfa'
import { useAuthStore } from '@/stores/auth'
import { extractError } from '@/app/auth/utils'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { StepUpModal } from '@/components/auth/StepUpModal'
import { useStepUp } from '@/hooks/useStepUp'

interface ConfirmState {
  title: string
  description: string
  confirmLabel: string
  onConfirm: () => void
}

/**
 * Staff passkey enrollment + management. Reached voluntarily from the security banner, or forced
 * by the must-enroll gate (409 MFA_ENROLLMENT_REQUIRED) / after a recovery-code login. Adds a
 * platform or cross-device (phone-QR) passkey; lists/removes credentials; (re)generates one-time
 * recovery codes (shown once).
 */
export default function MfaSetupPage() {
  const router = useRouter()
  const { isAuthenticated } = useAuthStore()
  const [creds, setCreds] = useState<StaffCredential[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  // Removing a passkey + regenerating recovery codes are factor changes — step-up-gated on the
  // backend (Phase 2a). Adding the first passkey is intentionally NOT gated (bootstrap).
  const stepUp = useStepUp()
  const [stepUpLabel, setStepUpLabel] = useState<string>()
  // Destructive-action confirmation (shared AlertDialog — project convention over window.confirm).
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await mfaApi.listCredentials()
      setCreds(r.data.data ?? [])
    } catch {
      setCreds([])
    }
  }, [])

  useEffect(() => { if (isAuthenticated) void load() }, [isAuthenticated, load])

  const addPasskey = useCallback(async () => {
    setBusy(true)
    try {
      const opts = await mfaApi.registerOptions()
      const optsJson = opts.data.data
      if (!optsJson) throw new Error('Сервер не вернул параметры passkey')
      const createJson = JSON.parse(optsJson) as { publicKey: Parameters<typeof startRegistration>[0]['optionsJSON'] }
      const registration = await startRegistration({ optionsJSON: createJson.publicKey })
      const label = typeof navigator !== 'undefined' ? deviceLabel(navigator.userAgent) : null
      await mfaApi.registerVerify(JSON.stringify(registration), label)
      toast.success('Passkey добавлен')
      await load()
    } catch (err) {
      // Cancelled prompt (NotAllowedError/AbortError) is intentional — no error toast.
      if (!isWebauthnCancellation(err)) toast.error(extractError(err, 'Не удалось добавить passkey'))
    } finally { setBusy(false) }
  }, [load])

  const remove = useCallback((id: string) => {
    setConfirmState({
      title: 'Удалить passkey?',
      description: 'Если он последний — вход вернётся к коду на почту.',
      confirmLabel: 'Удалить',
      onConfirm: () => {
        setStepUpLabel('Удалить passkey')
        stepUp.runWithStepUp(async () => {
          setBusy(true)
          try {
            await mfaApi.removeCredential(id)
            toast.success('Passkey удалён')
            await load()
          } catch (err) {
            toast.error(extractError(err, 'Не удалось удалить passkey'))
          } finally { setBusy(false) }
        })
      },
    })
  }, [load, stepUp])

  const genRecovery = useCallback(() => {
    setConfirmState({
      title: 'Сгенерировать новые коды восстановления?',
      description: 'Старые коды перестанут работать.',
      confirmLabel: 'Сгенерировать',
      onConfirm: () => {
        setStepUpLabel('Перевыпустить коды восстановления')
        stepUp.runWithStepUp(async () => {
          setBusy(true)
          try {
            const r = await mfaApi.regenerateRecoveryCodes()
            setRecoveryCodes(r.data.data ?? [])
          } catch (err) {
            toast.error(extractError(err, 'Не удалось сгенерировать коды'))
          } finally { setBusy(false) }
        })
      },
    })
  }, [stepUp])

  if (!isAuthenticated) {
    return (
      <Centered>
        <h1 className="text-xl font-semibold">Сессия не найдена</h1>
        <p className="text-muted-foreground">Войдите, чтобы настроить passkey.</p>
        <Button onClick={() => router.replace('/auth')}>Ко входу</Button>
      </Centered>
    )
  }

  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center px-4 py-10">
      <Card variant="flat" padding="none" className="p-7 shadow-sm">
        <div className="mb-1 flex items-center gap-2">
          <ShieldCheck size={20} className="text-primary" />
          <h1 className="text-xl font-semibold text-foreground">Passkey</h1>
        </div>
        <p className="mb-5 text-sm text-text-muted">
          Passkey (Touch ID / Windows Hello / телефон) — фишинг-устойчивый вход без кода на почту.
        </p>

        <Button className="w-full" onClick={() => void addPasskey()} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
          Добавить passkey
        </Button>

        <div className="mt-5 space-y-2">
          {creds === null ? (
            <div className="text-sm text-text-muted">Загрузка…</div>
          ) : creds.length === 0 ? (
            <div className="text-sm text-text-muted">Пока нет passkey. Добавьте хотя бы один.</div>
          ) : (
            creds.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-lg border border-border-rest px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{c.label || 'Passkey'}</div>
                  <div className="text-xs text-text-muted">Добавлен {fmtDate(c.createdAt)}</div>
                </div>
                <Button variant="outline" size="sm" onClick={() => void remove(c.id)} disabled={busy} title="Удалить">
                  <Trash2 size={14} />
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="mt-6 border-t border-border-rest pt-5">
          <div className="mb-2 text-sm font-medium text-foreground">Коды восстановления</div>
          <p className="mb-3 text-xs text-text-muted">
            На случай потери устройства. Сохраните в надёжном месте — показываются один раз.
          </p>
          {recoveryCodes ? (
            <div className="space-y-2">
              <div className="rounded-lg bg-surface-tinted p-3 font-mono text-sm text-foreground">
                {recoveryCodes.map((code) => <div key={code}>{code}</div>)}
              </div>
              <Button variant="outline" size="sm" className="w-full" onClick={() => void copyCodes(recoveryCodes)}>
                Скопировать коды
              </Button>
            </div>
          ) : (
            <Button variant="outline" className="w-full" onClick={() => void genRecovery()} disabled={busy}>
              Сгенерировать коды
            </Button>
          )}
        </div>

        <div className="mt-6 text-center">
          <button onClick={() => router.replace('/dashboard')} className="text-sm text-text-muted underline hover:text-foreground">
            Готово
          </button>
        </div>
      </Card>
      <StepUpModal open={stepUp.modalOpen} onOpenChange={stepUp.setModalOpen} onPassed={stepUp.handlePassed} actionLabel={stepUpLabel} />

      <AlertDialog open={confirmState !== null} onOpenChange={(o) => { if (!o) setConfirmState(null) }}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold">{confirmState?.title}</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-text-secondary">
              {confirmState?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl font-semibold">Отмена</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { confirmState?.onConfirm(); setConfirmState(null) }}
              className="rounded-xl bg-state-error-solid font-semibold text-white hover:bg-state-error-solid/90"
            >
              {confirmState?.confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      {children}
    </main>
  )
}

// A dismissed OS passkey prompt surfaces as NotAllowedError/AbortError — intentional, not a failure.
function isWebauthnCancellation(err: unknown): boolean {
  const name = (err as { name?: string } | null)?.name
  return name === 'NotAllowedError' || name === 'AbortError'
}

async function copyCodes(codes: string[]): Promise<void> {
  try {
    await navigator.clipboard.writeText(codes.join('\n'))
    toast.success('Коды скопированы')
  } catch {
    toast.error('Не удалось скопировать — выделите и скопируйте вручную')
  }
}

function deviceLabel(ua: string): string {
  if (/iPhone|iPad/.test(ua)) return 'iPhone/iPad'
  if (/Android/.test(ua)) return 'Android'
  if (/Macintosh/.test(ua)) return 'Mac'
  if (/Windows/.test(ua)) return 'Windows'
  if (/Linux/.test(ua)) return 'Linux'
  return 'Браузер'
}

function fmtDate(iso: string): string {
  try { return new Date(iso).toLocaleDateString('ru-RU') } catch { return iso }
}
