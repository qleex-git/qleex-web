import type { CSSProperties } from 'react'

export interface MotionProps { className: string; style?: CSSProperties }

const STAGGER_CAP_MS = 500
const STAGGER_STEP_MS = 50
const ABOVE_FOLD_COUNT = 3

/** Card entrance: fade+slide with stagger. Skip above-the-fold and seen. */
export function cardEnter(opts?: {
  index?: number; motionOK?: boolean; seen?: boolean
}): MotionProps {
  if (!opts?.motionOK || opts?.seen) return { className: '' }
  const i = opts?.index
  if (i != null && i < ABOVE_FOLD_COUNT) return { className: '' }
  const eff = i != null ? i - ABOVE_FOLD_COUNT : 0
  const delay = eff > 0 ? Math.min(eff * STAGGER_STEP_MS, STAGGER_CAP_MS) : 0
  return {
    className: 'animate-in fade-in slide-in-from-bottom-1 fill-mode-both duration-300',
    style: delay > 0 ? { animationDelay: `${delay}ms` } : undefined,
  }
}

/** Status change ring highlight. */
export function statusHighlight(motionOK?: boolean): string {
  return motionOK ? 'animate-highlight-ring' : ''
}

/** Step transition (BookingSheet steps). */
export function stepEnter(motionOK?: boolean): MotionProps {
  if (!motionOK) return { className: '' }
  return { className: 'animate-in fade-in duration-200' }
}

/** Pressable touch feedback. Disabled -> no transition. */
export function pressable(opts?: { disabled?: boolean; motionOK?: boolean }): string {
  if (opts?.disabled) return 'opacity-50 cursor-not-allowed'
  if (opts?.motionOK === false) return 'active:scale-[0.98]'
  return 'transition-all active:scale-[0.98]'
}
