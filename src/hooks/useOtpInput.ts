import { useState, useRef, useCallback } from 'react'

/**
 * Shared OTP input field handlers for 6-digit code entry.
 * Handles digit input, backspace navigation, paste, and auto-submit on completion.
 */
export function useOtpInput(onComplete: (code: string) => void) {
  const [values, setValues] = useState(['', '', '', '', '', ''])
  const refs = useRef<(HTMLInputElement | null)[]>([])

  const onChange = useCallback((index: number, value: string) => {
    if (!/^\d?$/.test(value)) return
    const next = [...values]
    next[index] = value
    setValues(next)
    if (value && index < 5) refs.current[index + 1]?.focus()
    if (value && index === 5) {
      const code = next.join('')
      if (code.length === 6) onComplete(code)
    }
  }, [values, onComplete])

  const onKeyDown = useCallback((index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !values[index] && index > 0) {
      refs.current[index - 1]?.focus()
    }
  }, [values])

  const onPaste = useCallback((e: React.ClipboardEvent) => {
    e.preventDefault()
    const paste = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (paste.length === 6) {
      setValues(paste.split(''))
      refs.current[5]?.focus()
      onComplete(paste)
    }
  }, [onComplete])

  const reset = useCallback(() => {
    setValues(['', '', '', '', '', ''])
    refs.current[0]?.focus()
  }, [])

  return { values, refs, onChange, onKeyDown, onPaste, reset }
}
