import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CollectionsSection } from '../CollectionsSection'
import { HOME_COLLECTIONS, collectionNarrowsSupply } from '@/features/home/collections'
import { ioInstances } from '@/test/setup'

const listMock = vi.fn()

vi.mock('@/lib/api', () => ({
  mastersApi: { list: (...args: unknown[]) => listMock(...args) },
}))

vi.mock('@/stores/city', () => ({
  useCityStore: () => ({
    selectedCity: { id: 'moscow', name: 'Москва', slug: 'moscow', timezone: 'Europe/Moscow', isPopular: true },
  }),
}))

const master = { id: 'm1', displayName: 'Ольга' }

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

/** Fire the IntersectionObserver the section registers for its prefetch sentinel. */
function scrollIntoView() {
  act(() => {
    for (const io of ioInstances) io.trigger([{ isIntersecting: true } as IntersectionObserverEntry])
  })
}

const NARROWING_COUNT = HOME_COLLECTIONS.filter((c) => collectionNarrowsSupply(c.filter)).length

beforeEach(() => {
  listMock.mockReset()
  listMock.mockResolvedValue({ data: { data: [master] } })
})

describe('CollectionsSection — request budget', () => {
  it('fires ZERO requests on mount: the homepage must not pay for a below-the-fold section', () => {
    render(<CollectionsSection />, { wrapper })
    expect(listMock).not.toHaveBeenCalled()
  })

  it('probes only the collections whose filter can actually be empty', async () => {
    render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(NARROWING_COUNT))
    // A sort-only collection ("Выбор клиентов") is never probed — sorting cannot
    // turn a non-empty city into an empty result.
    expect(listMock).toHaveBeenCalledTimes(HOME_COLLECTIONS.length - 1)
  })

  it('does not re-probe when the sentinel intersects again', async () => {
    render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(NARROWING_COUNT))
    scrollIntoView()
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(NARROWING_COUNT))
  })
})

describe('CollectionsSection — rendering', () => {
  it('renders nothing at all before the probes resolve (no empty heading)', () => {
    render(<CollectionsSection />, { wrapper })
    expect(screen.queryByRole('heading', { name: 'Подборки' })).not.toBeInTheDocument()
  })

  it('renders every collection when the city has supply', async () => {
    render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await screen.findByRole('heading', { name: 'Подборки' })
    for (const c of HOME_COLLECTIONS) {
      expect(screen.getByText(c.title)).toBeInTheDocument()
    }
  })

  it('drops a collection whose probe came back empty', async () => {
    // First narrowing collection is empty, the rest have supply.
    let call = 0
    listMock.mockImplementation(() => {
      call += 1
      return Promise.resolve({ data: { data: call === 1 ? [] : [master] } })
    })
    render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await screen.findByRole('heading', { name: 'Подборки' })
    await waitFor(() =>
      expect(screen.getAllByRole('link').length).toBe(HOME_COLLECTIONS.length - 1),
    )
  })

  it('hides the whole section — including the sort-only card — in a city with no supply', async () => {
    listMock.mockResolvedValue({ data: { data: [] } })
    const { container } = render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await waitFor(() => expect(listMock).toHaveBeenCalledTimes(NARROWING_COUNT))
    await waitFor(() => expect(container.querySelector('section')).toBeNull())
  })

  it('hides the section when the probes error — never links into an unknown catalog', async () => {
    listMock.mockRejectedValue(new Error('boom'))
    const { container } = render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await waitFor(() => expect(listMock).toHaveBeenCalled())
    await waitFor(() => expect(container.querySelector('section')).toBeNull())
  })
})

describe('CollectionsSection — semantics & a11y', () => {
  it('each card is a real link carrying the collection deep link and the city slug', async () => {
    render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await screen.findByRole('heading', { name: 'Подборки' })
    for (const c of HOME_COLLECTIONS) {
      const link = screen.getByText(c.title).closest('a')
      expect(link).toHaveAttribute('href', expect.stringContaining('/masters?'))
      expect(link!.getAttribute('href')).toContain('city=moscow')
    }
  })

  it('names the section by its own h2 instead of a duplicated aria-label', async () => {
    const { container } = render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    const heading = await screen.findByRole('heading', { name: 'Подборки', level: 2 })
    const section = container.querySelector('section')!
    expect(section).not.toHaveAttribute('aria-label')
    expect(section.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(heading.id).toBeTruthy()
  })

  it('gives every card a keyboard focus ring', async () => {
    render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await screen.findByRole('heading', { name: 'Подборки' })
    for (const link of screen.getAllByRole('link')) {
      expect(link.className).toContain('focus-visible:ring-2')
    }
  })

  it('hides the decorative gradient panel from assistive tech', async () => {
    const { container } = render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await screen.findByRole('heading', { name: 'Подборки' })
    expect(container.querySelectorAll('a [aria-hidden="true"]').length).toBe(HOME_COLLECTIONS.length)
  })

  it('uses h3 for card titles so the h2 → h3 outline stays intact', async () => {
    render(<CollectionsSection />, { wrapper })
    scrollIntoView()
    await screen.findByRole('heading', { name: 'Подборки' })
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(HOME_COLLECTIONS.length)
  })
})
