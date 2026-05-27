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
interface StepUpEntry {
  fn: () => void | Promise<void>
  onCancel?: () => void
}

export function useStepUp() {
  const [modalOpen, setModalOpen] = useState(false)
  // Stage 4 review T-H1 — only `setPending` is referenced (we read via the
  // functional updater inside handlePassed). `pending` value is intentionally
  // not used directly to avoid stale-closure reads.
  const [, setPending] = useState<StepUpEntry | null>(null)

  /**
   * Run [fn] after a fresh step-up OTP. Opens the modal immediately; runs
   * [fn] once the user confirms. If the user dismisses the modal without
   * confirming, [onCancel] fires so the caller can roll back any
   * synchronous-at-click setup. onCancel is scheduled via queueMicrotask
   * (NOT inside the setState updater) so it fires exactly once even under
   * React StrictMode double-render.
   */
  const runWithStepUp = useCallback(
    (fn: () => void | Promise<void>, options?: { onCancel?: () => void }) => {
      // Store the mutation closure for later invocation. Wrapping in `() => ...`
      // tells setState to store the value itself (not call it).
      setPending(() => ({ fn, onCancel: options?.onCancel }))
      setModalOpen(true)
    },
    [],
  )

  const handlePassed = useCallback(() => {
    setModalOpen(false)
    // Stage 4 review T-H1 — functional setState. Reading `pending` from
    // closure could be stale if `runWithStepUp` was called twice in rapid
    // succession before this callback's `useCallback` deps refresh.
    // The functional updater receives the latest value and atomically
    // returns null while invoking the fn outside the setState reducer.
    setPending((latest) => {
      if (latest) void latest.fn()
      return null
    })
  }, [])

  const handleOpenChange = useCallback((next: boolean) => {
    setModalOpen(next)
    if (!next) {
      // User cancelled — drop the pending mutation + fire onCancel so the
      // caller can roll back any synchronous-at-click setup.
      //
      // Iter-6 review MEDIUM-1: setState updaters must be pure. React
      // double-invokes them under StrictMode, which would fire onCancel
      // twice (safe today for closePopup which is idempotent, but a trap
      // for any future non-idempotent callback). Capture inside the
      // updater (return null), schedule onCancel via microtask so it runs
      // once after React commits.
      setPending((latest) => {
        if (latest?.onCancel) {
          const cb = latest.onCancel
          queueMicrotask(() => cb())
        }
        return null
      })
    }
  }, [])

  return {
    modalOpen,
    setModalOpen: handleOpenChange,
    handlePassed,
    runWithStepUp,
  }
}
