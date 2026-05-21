'use client'

import { useState, useCallback, useMemo } from 'react'

interface UseStepFlowOptions<S extends string> {
  steps: readonly S[]
  initialStep?: S
}

export function useStepFlow<S extends string>({ steps, initialStep }: UseStepFlowOptions<S>) {
  // Wave 11a — caller contract: `steps` is always non-empty. The
  // `isFirst`/`isLast` guards keep `next` and `back` from ever crossing
  // the bounds, so each indexed access is provably in-range.
  const [currentStep, setCurrentStep] = useState<S>(initialStep ?? steps[0]!)

  const currentIndex = useMemo(() => steps.indexOf(currentStep), [steps, currentStep])
  const isFirst = currentIndex === 0
  const isLast = currentIndex === steps.length - 1

  const next = useCallback(() => {
    if (!isLast) setCurrentStep(steps[currentIndex + 1]!)
  }, [currentIndex, isLast, steps])

  const back = useCallback(() => {
    if (!isFirst) setCurrentStep(steps[currentIndex - 1]!)
  }, [currentIndex, isFirst, steps])

  const goTo = useCallback((step: S) => setCurrentStep(step), [])
  const reset = useCallback(() => setCurrentStep(steps[0]!), [steps])

  return { currentStep, currentIndex, next, back, goTo, reset, isFirst, isLast }
}
