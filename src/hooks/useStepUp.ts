import { useCallback, useRef, useState } from 'react'

/**
 * Stage-4 step-up coordination hook. Pairs with [StepUpModal] to wrap any
 * mutation that requires a fresh re-auth marker on the backend.
 *
 * Usage:
 * ```tsx
 * const stepUp = useStepUp()
 * // In JSX:
 * <StepUpModal open={stepUp.modalOpen} onOpenChange={stepUp.setModalOpen}
 *              onPassed={stepUp.handlePassed} />
 *
 * // In handler:
 * stepUp.runWithStepUp(() => disconnectMutation.mutateAsync({ provider }))
 * ```
 *
 * Pre-emptive flow: opens the modal BEFORE calling the wrapped mutation
 * (instead of waiting for a 401 MISSING_OTP_MARKER from backend). This is
 * smoother UX — user sees "we need to confirm" before any failed network
 * round-trip. Backend still enforces the marker regardless.
 *
 * The pending mutation is stored in component state; when the modal calls
 * `onPassed`, the hook invokes it. If user cancels (closes modal without
 * confirming), the stored mutation is discarded.
 */
export function useStepUp() {
  const [modalOpen, setModalOpen] = useState(false)
  // The pending mutation lives in a ref, NOT state. A prior state-based version raced under React
  // 18 batching: on success the modal called onOpenChange(false) (which cleared pending) and then
  // onPassed() in the same batch, so the functional updater read `null` and the mutation never
  // fired. A ref is always current and is read/cleared synchronously, sidestepping the race
  // entirely — and avoids running a side-effect inside a setState updater.
  const pendingRef = useRef<(() => unknown) | null>(null)

  const runWithStepUp = useCallback((fn: () => unknown) => {
    pendingRef.current = fn
    setModalOpen(true)
  }, [])

  const handlePassed = useCallback(() => {
    setModalOpen(false)
    const fn = pendingRef.current
    pendingRef.current = null
    if (fn) void fn()
  }, [])

  const handleOpenChange = useCallback((next: boolean) => {
    setModalOpen(next)
    // User dismissed the modal (Esc / overlay / cancel) — drop the pending mutation. Success closes
    // the modal via handlePassed (a prop change, which does NOT trigger this), so the ref survives
    // until handlePassed fires it.
    if (!next) pendingRef.current = null
  }, [])

  return {
    modalOpen,
    setModalOpen: handleOpenChange,
    handlePassed,
    runWithStepUp,
  }
}
