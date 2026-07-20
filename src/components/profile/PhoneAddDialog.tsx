'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormError } from '@/components/ui/form-error'
import { ChevronLeft } from 'lucide-react'
import { useRequestAddPhone, useVerifyAddPhone } from '@/hooks/usePhoneManagement'
import { inlineErrorMessage } from '@/lib/inline-error'
import { toast } from 'sonner'

/**
 * Modal that walks a user through adding a verified phone to their account.
 *
 * Two-step flow inside one dialog (same shape as [EmailAddDialog]):
 *  1. `phone` — input the number, hit "Отправить код" → backend issues OTP
 *               via SMS to the entered number.
 *  2. `code`  — 6-digit OTP entry, hit "Подтвердить" → backend creates the
 *               verified `UserAuthIdentity(PHONE, …)` and we resolve.
 *
 * Triggered from `/profile/security` when the user has no verified phone
 * identity. Backend gating:
 *  - `app.phone.management.enabled` master flag (controller returns 404 when off)
 *  - Service-level staff rejection (SUPPORT / ADMIN / FINANCE / SUPER_ADMIN)
 *  - PhoneNormalizer enforces RU `+7` numbers — non-RU rejected with
 *    OTP_INVALID_IDENTIFIER (inline error surfaced below).
 *
 * No Turnstile widget — phone-management has no public-form abuse vector
 * comparable to email (SMS billing makes the per-IP rate-limit `phone_mgmt_request`
 * + per-(identifier × type) OTP cooldown the primary defenses; Turnstile
 * would add latency without proportionate ROI on the authenticated surface).
 *
 * No honeypot — same reasoning: authenticated form, the relevant bot vector
 * is already blocked by JWT requirement + per-user OTP cooldown.
 */
export interface PhoneAddDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Fires after the verify-add round-trip succeeds. Caller (`/profile/security`)
   * uses this to invalidate the `/me` query so the security page re-renders
   * with the new identity visible.
   */
  onVerified?: () => void
}

type Step = 'phone' | 'code'

export function PhoneAddDialog({ open, onOpenChange, onVerified }: PhoneAddDialogProps) {
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)

  const requestAdd = useRequestAddPhone()
  const verifyAdd = useVerifyAddPhone()

  function reset() {
    setStep('phone')
    setPhone('')
    setCode('')
    setPhoneError(null)
    setCodeError(null)
    // Stage 3 review (code MED, current) — React Query mutation hooks keep
    // their `.isError` / `.error` state across local component resets.
    // Without `.reset()`, reopening the dialog after a prior failure shows
    // stale error state in any consumer that reads from the mutation
    // (today only the dialog itself, but harmless to reset proactively).
    requestAdd.reset()
    verifyAdd.reset()
  }

  function handleClose(next: boolean) {
    onOpenChange(next)
    if (!next) reset()
  }

  async function handleSubmitPhone(e: React.FormEvent) {
    e.preventDefault()
    // Review H4: double-tap guard — `disabled` on the button doesn't catch
    // keyboard-Enter racing the re-render. Without this early-return, a
    // rapid keypress fires mutateAsync twice and burns two OTP SMS.
    if (requestAdd.isPending) return
    setPhoneError(null)
    const trimmed = phone.trim()
    // Lightweight client-side check — backend PhoneNormalizer does the real
    // validation (10/11-digit RU numbers, +7 prefix, etc.). We only reject
    // obviously-empty / too-short input here to save a round trip.
    const digits = trimmed.replace(/\D/g, '')
    if (digits.length < 10) {
      setPhoneError('Введите корректный номер телефона')
      return
    }
    try {
      await requestAdd.mutateAsync({ phone: trimmed })
      setStep('code')
    } catch (err) {
      const inline = inlineErrorMessage(err)
      if (inline) setPhoneError(inline)
    }
  }

  async function handleSubmitCode(e: React.FormEvent) {
    e.preventDefault()
    // Review H4: same double-tap guard as handleSubmitPhone.
    if (verifyAdd.isPending) return
    setCodeError(null)
    if (code.length !== 6) {
      setCodeError('Введите 6-значный код')
      return
    }
    try {
      await verifyAdd.mutateAsync({ phone: phone.trim(), code })
      toast.success('Номер подтверждён')
      handleClose(false)
      onVerified?.()
    } catch (err) {
      const inline = inlineErrorMessage(err)
      if (inline) setCodeError(inline)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            {step === 'code' && (
              <button
                type="button"
                onClick={() => setStep('phone')}
                aria-label="Назад"
                className="flex h-11 w-11 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
              >
                <ChevronLeft size={16} />
              </button>
            )}
            <DialogTitle>Добавьте телефон</DialogTitle>
          </div>
          <DialogDescription>
            {step === 'phone' ? (
              'Номер пригодится для SMS-уведомлений и восстановления доступа. Мы отправим 6-значный код.'
            ) : (
              <>Мы отправили код на <span className="font-medium text-foreground">{phone.trim()}</span></>
            )}
          </DialogDescription>
        </DialogHeader>

        {step === 'phone' ? (
          <form onSubmit={handleSubmitPhone} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="phone-add-input">Ваш номер</Label>
              <Input
                id="phone-add-input"
                data-testid="phone-add-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+7 999 123-45-67"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={requestAdd.isPending}
                error={phoneError}
                errorId="phone-add-input-error"
              />
              <FormError id="phone-add-input-error" className="text-xs">{phoneError}</FormError>
            </div>
            <Button
              type="submit"
              data-testid="phone-add-submit"
              disabled={requestAdd.isPending}
              className="w-full"
            >
              {requestAdd.isPending ? 'Отправляем…' : 'Отправить код'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleSubmitCode} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="phone-add-code">Код подтверждения</Label>
              <Input
                id="phone-add-code"
                data-testid="phone-add-code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                placeholder="• • • • • •"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={verifyAdd.isPending}
                className="text-center font-mono text-2xl tracking-[0.4em]"
                autoFocus // eslint-disable-line jsx-a11y/no-autofocus
                error={codeError}
                errorId="phone-add-code-error"
                aria-describedby={code.length !== 6 ? 'phone-add-code-blocked' : undefined}
              />
              <FormError id="phone-add-code-error" className="text-xs">{codeError}</FormError>
              {/* Submit stays disabled until 6 digits are entered. Without this
                  the button is a wall with no stated reason for a screen-reader
                  user. announce={false} — it tracks every keystroke. */}
              <FormError id="phone-add-code-blocked" announce={false} className="text-xs">
                {!codeError && code.length !== 6 ? 'Введите 6-значный код' : null}
              </FormError>
            </div>
            <Button
              type="submit"
              data-testid="phone-add-verify-submit"
              disabled={verifyAdd.isPending || code.length !== 6}
              aria-describedby={code.length !== 6 ? 'phone-add-code-blocked' : undefined}
              className="w-full"
            >
              {verifyAdd.isPending ? 'Проверяем…' : 'Подтвердить'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep('phone')}
              className="w-full"
              disabled={verifyAdd.isPending}
            >
              Изменить номер
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

