import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ClientPicker, type SelectedClient } from '../ClientPicker'

let lookupData: unknown = null

vi.mock('@/hooks/useDebounce', () => ({ useDebounce: (v: unknown) => v }))
vi.mock('@/hooks/useWalkIn', () => ({ useClientLookup: () => ({ data: lookupData }) }))
vi.mock('@/hooks/useClientCrm', () => ({
  useClients: () => ({ data: { content: [{ clientId: 'c1', name: 'Иван', totalVisits: 3, lastServiceId: 's1' }] } }),
}))

describe('ClientPicker', () => {
  beforeEach(() => { lookupData = null })
  afterEach(() => { vi.unstubAllEnvs() })

  it('shows the «без телефона» (name-only) option only when the off-platform flag is ON', async () => {
    vi.stubEnv('NEXT_PUBLIC_OFF_PLATFORM_BOOK_ENABLED', 'true')
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<ClientPicker selected={null} onSelect={onSelect} />)
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Имя клиента'), 'Гость Иван')
    await user.click(await screen.findByRole('button', { name: /Сохранить без телефона/ }))
    expect(onSelect).toHaveBeenCalledWith({ kind: 'new', name: 'Гость Иван', phone: undefined })
  })

  it('hides the name-only option when the flag is OFF (default)', async () => {
    const user = userEvent.setup()
    render(<ClientPicker selected={null} onSelect={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Имя клиента'), 'Иван')
    expect(screen.queryByRole('button', { name: /Сохранить без телефона/ })).not.toBeInTheDocument()
  })

  it('selects an existing client from the list with their last service', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<ClientPicker selected={null} onSelect={onSelect} lastServiceTitleFor={() => 'Маникюр'} />)
    // Rebook hint surfaces the resolved last-service title.
    expect(screen.getByText(/Маникюр/)).toBeInTheDocument()
    await user.click(screen.getByText('Иван'))
    expect(onSelect).toHaveBeenCalledWith({ kind: 'existing', clientId: 'c1', name: 'Иван', lastServiceId: 's1' })
  })

  it('creates a new client by phone', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<ClientPicker selected={null} onSelect={onSelect} />)
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Телефон клиента'), '89991234567')
    await user.type(screen.getByLabelText('Имя клиента'), 'Аня')
    await user.click(screen.getByRole('button', { name: 'Использовать этот телефон' }))
    expect(onSelect).toHaveBeenCalledWith({ kind: 'new', name: 'Аня', phone: '89991234567' })
  })

  it('does not enable the phone button for an obviously incomplete number', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<ClientPicker selected={null} onSelect={onSelect} />)
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Телефон клиента'), '12345')
    expect(screen.getByRole('button', { name: 'Использовать этот телефон' })).toBeDisabled()
  })

  it('surfaces a returning-client chip from dup-detection', async () => {
    lookupData = { clientId: 'c9', name: 'Пётр', lastServiceId: 's1' }
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<ClientPicker selected={null} onSelect={onSelect} />)
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Телефон клиента'), '89990000000')
    await user.click(await screen.findByRole('button', { name: /Это/ }))
    expect(onSelect).toHaveBeenCalledWith({ kind: 'existing', clientId: 'c9', name: 'Пётр', lastServiceId: 's1' })
  })

  it('shows the deposit-risk reliability badge for a high-risk returning client (#1)', async () => {
    lookupData = { clientId: 'c9', name: 'Пётр', reliabilityRisk: 'HIGH', noShowCount: 2, lateCancelCount: 1, recommendedDepositPercent: 50 }
    const user = userEvent.setup()
    render(<ClientPicker selected={null} onSelect={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Телефон клиента'), '89990000000')
    expect(await screen.findByText(/Высокий риск неявки.*неявок: 2.*отмен: 1.*депозит 50%/)).toBeInTheDocument()
  })

  it('hides the reliability badge for a LOW-risk client (or when the feature is off)', async () => {
    lookupData = { clientId: 'c9', name: 'Пётр', reliabilityRisk: 'LOW' }
    const user = userEvent.setup()
    render(<ClientPicker selected={null} onSelect={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Телефон клиента'), '89990000000')
    await screen.findByRole('button', { name: /Это/ }) // dup chip present
    expect(screen.queryByText(/риск неявки/)).not.toBeInTheDocument()
  })

  it('shows the selected client and clears it on «Изменить»', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const selected: SelectedClient = { kind: 'existing', clientId: 'c1', name: 'Иван' }
    render(<ClientPicker selected={selected} onSelect={onSelect} />)
    expect(screen.getByText('Иван')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Изменить клиента/ }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  describe('offline (walk-in) mode — name required, phone optional', () => {
    it('renders the name field before the phone field', async () => {
      const user = userEvent.setup()
      render(<ClientPicker selected={null} onSelect={vi.fn()} offline />)
      await user.click(screen.getByRole('button', { name: /Новый/ }))
      const inputs = screen.getAllByRole('textbox')
      expect(inputs[0]).toHaveAttribute('aria-label', 'Имя клиента')
      expect(inputs[1]).toHaveAttribute('aria-label', 'Телефон клиента')
    })

    it('commits the new client live as you type — no extra confirm button', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<ClientPicker selected={null} onSelect={onSelect} offline />)
      await user.click(screen.getByRole('button', { name: /Новый/ }))
      // No intermediate «Добавить клиента»/«Использовать этот телефон» step in the walk-in.
      expect(screen.queryByRole('button', { name: /Добавить клиента|Использовать этот телефон/ })).not.toBeInTheDocument()
      await user.type(screen.getByLabelText('Имя клиента'), 'Гость')
      // name-only is allowed; the phone is omitted
      expect(onSelect).toHaveBeenLastCalledWith({ kind: 'new', name: 'Гость', phone: undefined })
    })

    it('clears the selection when the name is emptied (name stays mandatory)', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<ClientPicker selected={null} onSelect={onSelect} offline />)
      await user.click(screen.getByRole('button', { name: /Новый/ }))
      await user.type(screen.getByLabelText('Имя клиента'), 'Х')
      await user.clear(screen.getByLabelText('Имя клиента'))
      expect(onSelect).toHaveBeenLastCalledWith(null)
    })

    it('attaches an optional phone when a valid one is entered', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<ClientPicker selected={null} onSelect={onSelect} offline />)
      await user.click(screen.getByRole('button', { name: /Новый/ }))
      await user.type(screen.getByLabelText('Имя клиента'), 'Аня')
      await user.type(screen.getByLabelText('Телефон клиента'), '89991234567')
      expect(onSelect).toHaveBeenLastCalledWith({ kind: 'new', name: 'Аня', phone: '89991234567' })
    })

    it('still surfaces the returning-client dup chip from the phone', async () => {
      lookupData = { clientId: 'c9', name: 'Пётр', lastServiceId: 's1' }
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<ClientPicker selected={null} onSelect={onSelect} offline />)
      await user.click(screen.getByRole('button', { name: /Новый/ }))
      await user.type(screen.getByLabelText('Телефон клиента'), '89990000000')
      await user.click(await screen.findByRole('button', { name: /Это/ }))
      expect(onSelect).toHaveBeenLastCalledWith({ kind: 'existing', clientId: 'c9', name: 'Пётр', lastServiceId: 's1' })
    })
  })
})
