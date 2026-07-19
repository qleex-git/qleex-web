import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PdTransferNotice } from '../PdTransferNotice'

describe('PdTransferNotice', () => {
  it('renders the shared 152-ФЗ consent copy under the given testid', () => {
    render(<PdTransferNotice testId="salon-transfer-notice" />)
    // The legally-sensitive string now lives in ONE place — assert it verbatim so a change
    // is a deliberate, reviewed edit rather than a silent drift between the two confirm steps.
    expect(screen.getByTestId('salon-transfer-notice')).toHaveTextContent(
      'Подтверждая запись, вы соглашаетесь передать имя и телефон мастеру для оказания услуги.',
    )
  })
})
