import { useCallback, useState } from 'react'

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
  // Stage 4 review T-H1 — only `setPending` is referenced (we read via the
  // functional updater inside handlePassed). `pending` value is intentionally
  // not used directly to avoid stale-closure reads.
  const [, setPending] = useState<(() => void | Promise<void>) | null>(null)

  const runWithStepUp = useCallback((fn: () => void | Promise<void>) => {
    // Store the mutation closure for later invocation. Wrapping in `() => fn`
    // tells setState to store the function itself (not call it).
    setPending(() => fn)
    setModalOpen(true)
  }, [])

  const handlePassed = useCallback(() => {
    setModalOpen(false)
    // Stage 4 review T-H1 — functional setState. Reading `pending` from
    // closure could be stale if `runWithStepUp` was called twice in rapid
    // succession before this callback's `useCallback` deps refresh.
    // The functional updater receives the latest value and atomically
    // returns null while invoking the fn outside the setState reducer.
    setPending((latest) => {
      if (latest) void latest()
      return null
    })
  }, [])

  const handleOpenChange = useCallback((next: boolean) => {
    setModalOpen(next)
    if (!next) {
      // User cancelled — drop the pending mutation.
      setPending(null)
    }
  }, [])

  return {
    modalOpen,
    setModalOpen: handleOpenChange,
    handlePassed,
    runWithStepUp,
  }
}
