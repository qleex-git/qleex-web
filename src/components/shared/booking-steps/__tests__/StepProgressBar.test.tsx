import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StepProgressBar } from '../StepProgressBar'
import type { Step } from '../types'

/**
 * Guards the progress-bar defect fix (audit #5). The bar's denominator is the
 * list of steps THIS booking actually traverses, so conditional steps (a
 * preselected service that skips the picker, a variant-less service) are
 * reflected correctly instead of the old fixed ['variant','date','confirm','done'].
 */
const valuenow = () => Number(screen.getByRole('progressbar').getAttribute('aria-valuenow'))

describe('StepProgressBar (audit #5 — progress-bar defect fix)', () => {
  it('shows the first quarter on step 1 of an un-preselected flow (was 0% before)', () => {
    const steps: Step[] = ['service', 'date', 'confirm', 'done']
    render(<StepProgressBar steps={steps} currentStep="service" />)
    expect(valuenow()).toBe(25) // 1/4 — never an empty bar while on step 1
  })

  it('a variant-less, preselected booking opens at ~33% on the date step, not 50%', () => {
    const steps: Step[] = ['date', 'confirm', 'done'] // no service, no variant step
    render(<StepProgressBar steps={steps} currentStep="date" />)
    expect(valuenow()).toBe(33) // 1/3 — the first third is visible
  })

  it('counts the variant step only when the flow includes it', () => {
    const steps: Step[] = ['service', 'variant', 'date', 'confirm', 'done']
    render(<StepProgressBar steps={steps} currentStep="date" />)
    expect(valuenow()).toBe(60) // 3/5
  })

  it('fills (not empties) the bar when currentStep is outside the list', () => {
    const steps: Step[] = ['date', 'confirm', 'done']
    render(<StepProgressBar steps={steps} currentStep={'variant' as Step} />)
    expect(valuenow()).toBe(100) // progress never visually regresses mid-flow
  })
})
