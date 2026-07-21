import { expect } from 'vitest'
import { waitFor } from '@testing-library/react'

/**
 * Assert that a vaul `<Drawer>` has actually been dismissed.
 *
 * WHY THIS IS NOT `queryByRole('dialog')).not.toBeInTheDocument()`:
 * vaul unmounts its content only after the exit transition reports back, and
 * jsdom never fires `transitionend` / `animationend` for it (verified: the node
 * is still mounted 1.2s after close, and synthesising both events does not move
 * it). So DOM removal — and with it a11y-tree removal and Radix's focus
 * restoration to the trigger — is browser-only territory.
 *
 * What IS observable, and what this checks, is that the dismiss actually ran
 * rather than a flag being flipped: BOTH the content and the overlay report
 * `data-state="closed"`, AND the content has been translated fully out of the
 * viewport. A drawer stuck open (the failure this guards) satisfies none of the
 * three.
 */
export async function expectDrawerDismissed() {
  await waitFor(() => {
    const content = document.querySelector('[data-slot="drawer-content"]')
    expect(content).toHaveAttribute('data-state', 'closed')

    const overlay = document.querySelector('[data-slot="drawer-overlay"]')
    expect(overlay).toHaveAttribute('data-state', 'closed')

    // e.g. "translate3d(0, 708px, 0)" — the offset must be a real, positive
    // downward shift, not the identity transform of an open sheet.
    const offset = /translate3d\(0(?:px)?,\s*(-?[\d.]+)px/.exec(
      (content as HTMLElement).style.transform
    )
    expect(offset, 'drawer content carries no dismiss transform').not.toBeNull()
    expect(Number(offset![1])).toBeGreaterThan(0)
  })
}
