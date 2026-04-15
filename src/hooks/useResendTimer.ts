import { useState, useEffect } from 'react'

/**
 * Countdown timer for OTP resend functionality.
 * Returns the remaining seconds and a function to start the timer.
 */
export function useResendTimer(initialSeconds = 0) {
  const [remaining, setRemaining] = useState(initialSeconds)

  useEffect(() => {
    if (remaining <= 0) return
    const t = setTimeout(() => setRemaining(r => r - 1), 1000)
    return () => clearTimeout(t)
  }, [remaining])

  function start(seconds = 60) {
    setRemaining(seconds)
  }

  function reset() {
    setRemaining(0)
  }

  return { remaining, start, reset, isActive: remaining > 0 }
}
