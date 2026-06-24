import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { WalkInBookingSheet } from '../WalkInBookingSheet'
import type { MasterService } from '@/types/api'

const mutate = vi.fn()
let lookupData: unknown = null

vi.mock('@/hooks/useDebounce', () => ({ useDebounce: (v: unknown) => v }))
vi.mock('@/hooks/useWalkIn', () => ({
  useWalkInBooking: () => ({ mutate, isPending: false }),
  useClientLookup: () => ({ data: lookupData }),
}))
vi.mock('@/hooks/useClientCrm', () => ({
  useClients: () => ({ data: { content: [{ clientId: 'c1', name: 'Иван', totalVisits: 3, lastServiceId: 's1' }] } }),
}))
// ResponsiveSheet → plain div so children always render in jsdom.
vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ children, open }: { children: React.ReactNode; open: boolean }) => (open ? <div>{children}</div> : null),
}))

const services: MasterService[] = [
  { id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60 } as MasterService,
]

function renderSheet() {
  return render(<WalkInBookingSheet open startsAt={new Date(2026, 3, 4, 12, 0)} services={services} onOpenChange={vi.fn()} />)
}

describe('WalkInBookingSheet', () => {
  beforeEach(() => { mutate.mockClear(); lookupData = null })

  it('renders the master services and the time', () => {
    renderSheet()
    expect(screen.getByText(/Маникюр — 60 мин · 1500/)).toBeInTheDocument()
  })

  it('creates a walk-in for an existing client picked from the list', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.selectOptions(screen.getByLabelText('Услуга'), 's1')
    await user.click(screen.getByText('Иван')) // pick existing client
    await user.click(screen.getByRole('button', { name: 'Создать запись' }))

    expect(mutate).toHaveBeenCalledTimes(1)
    expect(mutate.mock.calls[0]![0]).toMatchObject({ serviceId: 's1', clientId: 'c1' })
  })

  it('rebooks an existing client in one tap by pre-selecting their last service', async () => {
    const user = userEvent.setup()
    renderSheet()
    // No manual service select — picking the returning client pre-fills their last service (T0.6).
    await user.click(screen.getByText('Иван'))
    await user.click(screen.getByRole('button', { name: 'Создать запись' }))
    expect(mutate.mock.calls[0]![0]).toMatchObject({ serviceId: 's1', clientId: 'c1' })
  })

  it('creates a combo walk-in with an additional service', async () => {
    const user = userEvent.setup()
    const services2: MasterService[] = [
      { id: 's1', title: 'Маникюр', price: 1500, durationMinutes: 60 } as MasterService,
      { id: 's2', title: 'Педикюр', price: 2000, durationMinutes: 90 } as MasterService,
    ]
    render(<WalkInBookingSheet open startsAt={new Date(2026, 3, 4, 12, 0)} services={services2} onOpenChange={vi.fn()} />)
    await user.selectOptions(screen.getByLabelText('Услуга'), 's1')
    await user.selectOptions(screen.getByLabelText('Добавить услугу'), 's2')
    await user.click(screen.getByText('Иван'))
    await user.click(screen.getByRole('button', { name: 'Создать запись' }))
    expect(mutate.mock.calls[0]![0]).toMatchObject({ serviceId: 's1', additionalServiceIds: ['s2'], clientId: 'c1' })
  })

  it('creates a walk-in for a new offline client live — name required, phone optional, no confirm step', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.selectOptions(screen.getByLabelText('Услуга'), 's1')
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Имя клиента'), 'Аня')
    await user.type(screen.getByLabelText('Телефон клиента'), '89991234567')
    // No intermediate confirm button — go straight to creating the booking.
    await user.click(screen.getByRole('button', { name: 'Создать запись' }))

    expect(mutate.mock.calls[0]![0]).toMatchObject({ serviceId: 's1', clientPhone: '89991234567', clientName: 'Аня' })
  })

  it('creates a name-only offline walk-in (no phone)', async () => {
    const user = userEvent.setup()
    renderSheet()
    await user.selectOptions(screen.getByLabelText('Услуга'), 's1')
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Имя клиента'), 'Гость')
    await user.click(screen.getByRole('button', { name: 'Создать запись' }))

    const payload = mutate.mock.calls[0]![0]
    expect(payload).toMatchObject({ serviceId: 's1', clientName: 'Гость' })
    expect(payload.clientPhone).toBeUndefined()
  })

  it('expands an inline calendar so the booking date can be changed', async () => {
    const user = userEvent.setup()
    renderSheet()
    const dateBtn = screen.getByLabelText('Дата записи')
    expect(dateBtn).toHaveAttribute('aria-expanded', 'false')
    await user.click(dateBtn)
    expect(dateBtn).toHaveAttribute('aria-expanded', 'true')
  })

  it('pre-selects the client + last service from presetClient (C1 «Записать»)', async () => {
    const user = userEvent.setup()
    render(
      <WalkInBookingSheet
        open
        startsAt={new Date(2026, 3, 4, 12, 0)}
        services={services}
        onOpenChange={vi.fn()}
        presetClient={{ clientId: 'cp', name: 'Ольга', lastServiceId: 's1' }}
      />,
    )
    // Client locked + service pre-filled → just submit.
    expect(screen.getByText('Ольга')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Создать запись' }))
    expect(mutate.mock.calls[0]![0]).toMatchObject({ serviceId: 's1', clientId: 'cp' })
    // Mutual exclusion — the backend rejects clientId + clientPhone together.
    expect(mutate.mock.calls[0]![0]).not.toHaveProperty('clientPhone')
  })

  it('surfaces a returning-client chip from dup-detection and pre-selects the last service', async () => {
    lookupData = { clientId: 'c9', name: 'Аня', lastVisitAt: '2026-03-01T10:00:00Z', completedVisits: 2, lastServiceId: 's1' }
    const user = userEvent.setup()
    renderSheet()
    await user.click(screen.getByRole('button', { name: /Новый/ }))
    await user.type(screen.getByLabelText('Телефон клиента'), '89991234567')

    const chip = await screen.findByRole('button', { name: /Это/ })
    await user.click(chip)
    // Service pre-selected from the returning client's last service → submit goes through with clientId.
    await user.click(screen.getByRole('button', { name: 'Создать запись' }))
    expect(mutate.mock.calls[0]![0]).toMatchObject({ serviceId: 's1', clientId: 'c9' })
  })
})
