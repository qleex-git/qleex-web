import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Location } from '@/lib/location/types'
import { ConfirmStep } from '../ConfirmStep'

const baseDraft: Location = {
  displayAddress: 'Москва, ул. Тверская, д. 1',
  shortAddress: 'Тверская 1',
  lat: 55.7558,
  lng: 37.6173,
  precisionLevel: 'EXACT',
  geoSource: 'DADATA',
  isRouteSafeToOpen: true,
  isPubliclyVisible: true,
}

describe('ConfirmStep', () => {
  it('renders the resolved address', () => {
    render(
      <ConfirmStep
        draft={baseDraft}
        accessNotes={{}}
        onAccessNotesChange={() => {}}
        onConfirm={() => {}}
        onBack={() => {}}
        askArrivalNotes={false}
        arrivalIntent="studio"
      />,
    )
    expect(screen.getByText('Москва, ул. Тверская, д. 1')).toBeInTheDocument()
  })

  it('renders the landmark fallback line when present', () => {
    const draft = { ...baseDraft, landmarkFallback: 'Рядом с метро' }
    render(
      <ConfirmStep
        draft={draft}
        accessNotes={{}}
        onAccessNotesChange={() => {}}
        onConfirm={() => {}}
        onBack={() => {}}
        askArrivalNotes={false}
        arrivalIntent="studio"
      />,
    )
    expect(screen.getByText('Рядом с метро')).toBeInTheDocument()
  })

  it('hides the cancel button when onCancel is undefined', () => {
    render(
      <ConfirmStep
        draft={baseDraft}
        accessNotes={{}}
        onAccessNotesChange={() => {}}
        onConfirm={() => {}}
        onBack={() => {}}
        askArrivalNotes={false}
        arrivalIntent="studio"
      />,
    )
    expect(screen.queryByText('Отмена')).not.toBeInTheDocument()
  })

  it('shows the cancel button when onCancel is provided + fires it on click', async () => {
    const onCancel = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(
      <ConfirmStep
        draft={baseDraft}
        accessNotes={{}}
        onAccessNotesChange={() => {}}
        onConfirm={() => {}}
        onBack={() => {}}
        askArrivalNotes={false}
        arrivalIntent="studio"
        onCancel={onCancel}
      />,
    )

    const cancel = screen.getByText('Отмена')
    expect(cancel).toBeInTheDocument()
    await user.click(cancel)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('clicking "Подтвердить" fires onConfirm', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(
      <ConfirmStep
        draft={baseDraft}
        accessNotes={{}}
        onAccessNotesChange={() => {}}
        onConfirm={onConfirm}
        onBack={() => {}}
        askArrivalNotes={false}
        arrivalIntent="studio"
      />,
    )

    await user.click(screen.getByText('Подтвердить'))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('clicking "Назад" (in StepHeader) fires onBack', async () => {
    const onBack = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(
      <ConfirmStep
        draft={baseDraft}
        accessNotes={{}}
        onAccessNotesChange={() => {}}
        onConfirm={() => {}}
        onBack={onBack}
        askArrivalNotes={false}
        arrivalIntent="studio"
      />,
    )

    // StepHeader renders the back button as the first <button> with no
    // text — find it by role and click.
    const buttons = screen.getAllByRole('button')
    // First button is back arrow (StepHeader); subsequent are Confirm.
    await user.click(buttons[0]!)
    expect(onBack).toHaveBeenCalled()
  })
})
