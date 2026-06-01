'use client'

import { ChevronLeft, MailCheck } from 'lucide-react'

interface AuthMagicLinkSentStepProps {
  /** The email the link was sent to (shown for reassurance). */
  email: string
  onBack: () => void
}

/**
 * Confirmation after a magic-link request. Deliberately gives no hint about
 * whether the email belongs to an existing account (the request endpoint always
 * succeeds — unified sign-in/sign-up, no enumeration).
 */
export function AuthMagicLinkSentStep({ email, onBack }: AuthMagicLinkSentStepProps) {
  return (
    <>
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          aria-label="Назад"
          className="flex h-10 w-10 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-tinted"
        >
          <ChevronLeft size={18} />
        </button>
        <p className="font-display text-xl font-semibold text-foreground">Проверьте почту</p>
      </div>

      <div className="flex flex-col items-center gap-4 py-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-tinted text-accent">
          <MailCheck size={28} />
        </div>
        <p className="text-sm text-text-secondary">
          Мы отправили ссылку для входа на{' '}
          <span className="font-medium text-foreground">{email}</span>. Откройте письмо
          и нажмите кнопку — ссылка действует ограниченное время и работает один раз.
        </p>
        <p className="text-xs text-text-muted">
          Не пришло? Проверьте «Спам» или вернитесь и запросите ссылку ещё раз.
        </p>
      </div>
    </>
  )
}
