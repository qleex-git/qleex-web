import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const replaceMock = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: replaceMock }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { id: 'u1', name: 'Анна', role: 'MASTER' } }),
}))
vi.mock('@/hooks/useCities', () => ({
  useCities: () => ({ data: [{ id: 'c1', name: 'Москва' }] }),
}))
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))
// CityAutocomplete's "моего города нет в списке" mode searches DaData for a city.
// Default to [] so the unrelated step-5 address picker (useMapReverse) never sees
// `undefined.then`; the waitlist test overrides it with a city suggestion.
vi.mock('@/lib/location/geocoding', async (importActual) => ({
  ...(await importActual<typeof import('@/lib/location/geocoding')>()),
  searchAddress: vi.fn(async () => []),
}))

const draftMock = { value: null as unknown }
vi.mock('@/lib/master-onboarding/draft', () => ({
  loadDraft: () => draftMock.value,
  saveDraft: vi.fn(),
  clearDraft: vi.fn(),
  clearAllOnboardingDrafts: vi.fn(),
}))

const api = vi.hoisted(() => ({
  getMyProfile: vi.fn(),
  createProfile: vi.fn(),
  updateProfile: vi.fn(),
  addService: vi.fn(),
  replaceSchedule: vi.fn(),
  addPortfolioPhoto: vi.fn(),
}))
vi.mock('@/lib/api', () => ({ mastersApi: api }))

import MasterOnboardingPage from '../page'
import { searchAddress } from '@/lib/location/geocoding'

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MasterOnboardingPage />
    </QueryClientProvider>
  )
}

beforeEach(() => {
  replaceMock.mockReset()
  draftMock.value = null
  Object.values(api).forEach((m) => m.mockReset())
})

describe('master onboarding wizard', () => {
  it('redirects an already-onboarded master (profile, no draft) to the dashboard', async () => {
    api.getMyProfile.mockResolvedValue({ data: { data: { displayName: 'Анна' } } })
    renderPage()
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/dashboard'))
  })

  it('starts the wizard for a fresh master (no profile, no draft)', async () => {
    api.getMyProfile.mockResolvedValue({ data: { data: null } })
    renderPage()
    expect(await screen.findByText('Кто вы?')).toBeInTheDocument()
    expect(replaceMock).not.toHaveBeenCalled()
  })

  it('step 2 create is idempotent — a 409 falls back to update without crashing', async () => {
    const user = userEvent.setup()
    api.getMyProfile.mockResolvedValue({ data: { data: null } })
    api.createProfile.mockRejectedValue(Object.assign(new Error('conflict'), { isAxiosError: true, response: { status: 409 } }))
    api.updateProfile.mockResolvedValue({ data: { data: {} } })

    renderPage()
    await screen.findByText('Кто вы?')
    await user.click(screen.getByRole('button', { name: 'Далее' })) // step 0 → 1

    await user.type(await screen.findByLabelText('Имя или название'), 'Анна')
    await user.type(screen.getByLabelText('Город'), 'Москва')
    await user.click(screen.getByRole('button', { name: 'Далее' }))

    // 409 on create → update fallback ran, wizard advanced to categories (no crash).
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalled())
    expect(await screen.findByText('Чем вы занимаетесь?')).toBeInTheDocument()
  })

  it('«Другое» is selectable and custom services submit via addService with category=OTHER', async () => {
    const user = userEvent.setup()
    api.getMyProfile.mockResolvedValue({ data: { data: null } })
    api.createProfile.mockResolvedValue({ data: { data: {} } })
    api.addService.mockResolvedValue({ data: { data: {} } })

    renderPage()
    await screen.findByText('Кто вы?')
    await user.click(screen.getByRole('button', { name: 'Далее' })) // step 0 → 1

    await user.type(await screen.findByLabelText('Имя или название'), 'Анна')
    await user.type(screen.getByLabelText('Город'), 'Москва')
    await user.click(screen.getByRole('button', { name: 'Далее' })) // create → step 2

    // Категория «Другое» больше не скрыта — выбираем её.
    await user.click(await screen.findByRole('button', { name: 'Другое' }))
    await user.click(screen.getByRole('button', { name: 'Далее' })) // categories → 3

    // OTHER has no templates — a free-text service row renders instead.
    const titleInput = await screen.findByLabelText('Название услуги')
    await user.type(titleInput, 'Пирсинг')
    // The "+ add one more" button appears once the first row is filled.
    expect(screen.getByRole('button', { name: '+ Добавить ещё услугу' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Далее' })) // submit services
    await waitFor(() =>
      expect(api.addService).toHaveBeenCalledWith(expect.objectContaining({ title: 'Пирсинг', category: 'OTHER' })),
    )
  })

  it('skips required steps → honest "Почти готово" (not-yet-published) done screen', async () => {
    const user = userEvent.setup()
    api.getMyProfile.mockResolvedValue({ data: { data: null } })
    api.createProfile.mockResolvedValue({ data: { data: {} } })

    renderPage()
    await screen.findByText('Кто вы?')
    await user.click(screen.getByRole('button', { name: 'Далее' })) // step 0 → 1

    await user.type(await screen.findByLabelText('Имя или название'), 'Анна')
    await user.type(screen.getByLabelText('Город'), 'Москва')
    await user.click(screen.getByRole('button', { name: 'Далее' })) // create → step 2

    await user.click(await screen.findByRole('button', { name: 'Пропустить' })) // categories → 3
    await user.click(await screen.findByRole('button', { name: 'Пропустить' })) // services → 4
    // schedule step: "Пропустить" opens a confirm dialog (soft-guard) instead of advancing
    await user.click(await screen.findByRole('button', { name: 'Пропустить' }))
    const skipDialog = await screen.findByRole('alertdialog')
    await user.click(within(skipDialog).getByRole('button', { name: 'Пропустить' })) // confirm → step 5

    // step 5 = location → "Заполнить позже" → step 6 (photos)
    await user.click(await screen.findByRole('button', { name: 'Заполнить позже' }))
    expect(await screen.findByText('Покажите свои работы')).toBeInTheDocument()

    // step 6 = photos → "Пропустить" → step 7 (done). All required steps
    // (services + schedule + address) were skipped, so the SERVER profile
    // (mocked null → not go-live-ready) yields the honest "Почти готово" screen,
    // NOT the celebratory "Профиль готов!" — the draft won't be published.
    await user.click(screen.getByRole('button', { name: 'Пропустить' }))
    expect(await screen.findByText('Почти готово')).toBeInTheDocument()
    expect(screen.queryByText('Профиль готов! 🎉')).not.toBeInTheDocument()
  })

  it('off-platform city: «Моего города нет» → DaData pick → waitlist → «город скоро появится» (no dead-end)', async () => {
    const user = userEvent.setup()
    api.getMyProfile.mockResolvedValue({ data: { data: null } })
    api.createProfile.mockResolvedValue({ data: { data: {} } })
    vi.mocked(searchAddress).mockResolvedValue([
      { value: 'г Урюпинск', data: { city: 'Урюпинск', fias_id: 'fias-uru' } },
    ] as never)

    renderPage()
    await screen.findByText('Кто вы?')
    await user.click(screen.getByRole('button', { name: 'Далее' })) // step 0 → 1

    await user.type(await screen.findByLabelText('Имя или название'), 'Мастер')

    // Open the city picker and switch to the off-platform ("нет в списке") mode.
    await user.click(screen.getByLabelText('Город'))
    await user.click(await screen.findByRole('button', { name: /Моего города нет в списке/ }))

    // Type the city → a DaData suggestion appears → pick it (verifies the city).
    await user.type(screen.getByLabelText('Город'), 'Урюпинск')
    await user.click(await screen.findByText('г Урюпинск'))

    // Proceed → backend gets the waitlist flag, and we land on the "город скоро" screen
    // (NOT a dead-end, and NOT the normal step-2 «Чем вы занимаетесь?»).
    await user.click(screen.getByRole('button', { name: 'Далее' }))

    await waitFor(() =>
      expect(api.createProfile).toHaveBeenCalledWith(
        expect.objectContaining({ city: 'Урюпинск', cityPending: true }),
      ),
    )
    expect(await screen.findByText(/Ваш город скоро появится/)).toBeInTheDocument()
  })
})

// ── Step 4: schedule mode («одинаково во все дни» vs «по дням») ───────────────
describe('master onboarding — schedule step', () => {
  async function goToScheduleStep() {
    const user = userEvent.setup()
    api.getMyProfile.mockResolvedValue({ data: { data: null } })
    api.createProfile.mockResolvedValue({ data: { data: {} } })
    api.replaceSchedule.mockResolvedValue({ data: { data: [] } })

    renderPage()
    await screen.findByText('Кто вы?')
    await user.click(screen.getByRole('button', { name: 'Далее' })) // 0 → 1
    await user.type(await screen.findByLabelText('Имя или название'), 'Анна')
    await user.type(screen.getByLabelText('Город'), 'Москва')
    await user.click(screen.getByRole('button', { name: 'Далее' })) // create → 2
    await user.click(await screen.findByRole('button', { name: 'Пропустить' })) // → 3
    await user.click(await screen.findByRole('button', { name: 'Пропустить' })) // → 4
    await screen.findByText('Когда вы работаете?')
    return user
  }

  it('offers both modes and previews exactly what will be saved', async () => {
    await goToScheduleStep()
    // The mode switch is a real radiogroup now (shared SegmentedControl): it
    // used to be two plain buttons with no role and no aria-pressed, so the
    // chosen mode did not exist for a screen reader at all.
    expect(screen.getByRole('radio', { name: /Одинаково во все дни/i })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: /Настроить по дням/i })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByTestId('onboarding-schedule-preview')).toHaveTextContent('Пн–Пт · 10:00–20:00')
  })

  it('preview follows the chosen preset', async () => {
    const user = await goToScheduleStep()
    await user.click(screen.getByRole('button', { name: /Каждый день/i }))
    expect(screen.getByTestId('onboarding-schedule-preview')).toHaveTextContent('Пн–Вс · 10:00–20:00')
  })

  it('«по дням» reveals per-day switches seeded from the chosen preset and saves them', { timeout: 15_000 }, async () => {
    const user = await goToScheduleStep()
    await user.click(screen.getByRole('radio', { name: /Настроить по дням/i }))

    const switches = screen.getAllByRole('switch')
    expect(switches).toHaveLength(7)
    // Seeded from the Пн–Пт preset: Sat/Sun off.
    expect(switches[5]!).toHaveAttribute('aria-checked', 'false')

    await user.click(switches[5]!) // enable Сб
    expect(screen.getByTestId('onboarding-schedule-preview')).toHaveTextContent('Пн–Сб · 10:00–20:00')

    await user.click(screen.getByRole('button', { name: 'Далее' }))
    await waitFor(() => expect(api.replaceSchedule).toHaveBeenCalled())
    const slots = api.replaceSchedule.mock.calls[0]![0]
    expect(slots).toHaveLength(6)
    expect(slots).toContainEqual({ dayOfWeek: 'SATURDAY', startTime: '10:00', endTime: '20:00' })
  })

  it('«по дням» with every day off blocks the step instead of saving an empty schedule', async () => {
    const user = await goToScheduleStep()
    await user.click(screen.getByRole('radio', { name: /Настроить по дням/i }))
    for (const sw of screen.getAllByRole('switch')) {
      if (sw.getAttribute('aria-checked') === 'true') await user.click(sw)
    }
    await user.click(screen.getByRole('button', { name: 'Далее' }))
    expect(await screen.findByTestId('onboarding-schedule-error')).toBeInTheDocument()
    expect(api.replaceSchedule).not.toHaveBeenCalled()
  })
})
