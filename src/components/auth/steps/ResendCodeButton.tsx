'use client'

import { useEffect, useRef, useState } from 'react'

interface ResendCodeButtonProps {
  /** Re-request the code/link. Countdown restarts once this resolves. */
  onResend: () => Promise<void>
  /** Cooldown in seconds before resend is allowed again (default 45). */
  cooldownSeconds?: number
  /** Idle label (default "Отправить код повторно"). */
  label?: string
}

/**
 * Inline "resend" affordance with a cooldown timer, shared by the OTP,
 * Telegram-OTP and magic-link-sent steps. Starts counting down on mount
 * (a code was just sent) and restarts after each successful resend, so the
 * user never leaves the step to request another code.
 */
export function ResendCodeButton({
  onResend,
  cooldownSeconds = 45,
  label = 'Отправить код повторно',
}: ResendCodeButtonProps) {
  const [remaining, setRemaining] = useState(cooldownSeconds)
  const [sending, setSending] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  function startCountdown() {
    setRemaining(cooldownSeconds)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          if (timerRef.current) clearInterval(timerRef.current)
          timerRef.current = null
          return 0
        }
        return r - 1
      })
    }, 1000)
  }

  useEffect(() => {
    startCountdown()
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function handleClick() {
    if (remaining > 0 || sending) return
    setSending(true)
    try {
      await onResend()
      startCountdown()
    } finally {
      setSending(false)
    }
  }

  const disabled = remaining > 0 || sending

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className="w-full text-center text-sm font-medium text-text-secondary transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:text-text-muted disabled:hover:text-text-muted"
    >
      {sending
        ? 'Отправляем…'
        : remaining > 0
          ? `Отправить повторно через ${remaining} с`
          : label}
    </button>
  )
}
