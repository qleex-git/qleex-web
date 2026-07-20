import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
// CatalogEmptyState now reports a view via `track()`, which starts a flush
// setInterval and a pagehide/sendBeacon listener. Harmless in the browser,
// a leaked timer per mount in jsdom — mock it, as the other suites do.
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }))

import { CatalogEmptyState } from '../CatalogEmptyState'

describe('CatalogEmptyState — funnel', () => {
  it('no_results: reset stays primary, but the notify CTA is offered as a secondary demand signal (audit #4)', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    const onNotify = vi.fn()
    const onBrowseAllCities = vi.fn()
    render(
      <CatalogEmptyState
        reason="no_results"
        cityName="Москва"
        query="брови"
        onReset={onReset}
        onNotify={onNotify}
        onBrowseAllCities={onBrowseAllCities}
      />,
    )

    expect(screen.getByText(/По запросу «брови»/)).toBeInTheDocument()

    // A zero-supply expansion city reached via a search/category link looks identical to
    // an over-filtered one (both have an active query), so the demand-capture CTA must be
    // reachable here — but reset is the primary action and notify is the secondary one.
    const reset = screen.getByTestId('empty-reset')
    const notify = screen.getByTestId('empty-notify')
    expect(reset.className).toContain('bg-primary')      // primary (filled)
    expect(notify.className).not.toContain('bg-primary') // secondary (outline)

    await user.click(reset)
    expect(onReset).toHaveBeenCalledTimes(1)
    await user.click(notify)
    expect(onNotify).toHaveBeenCalledTimes(1)
    await user.click(screen.getByTestId('empty-browse-all'))
    expect(onBrowseAllCities).toHaveBeenCalledTimes(1)
  })

  it('no_supply: renders the waitlist CTA and fires onNotify, no reset button', async () => {
    const user = userEvent.setup()
    const onNotify = vi.fn()
    const onBrowseAllCities = vi.fn()
    render(
      <CatalogEmptyState
        reason="no_supply"
        cityName="Казань"
        onNotify={onNotify}
        onBrowseAllCities={onBrowseAllCities}
      />,
    )

    expect(screen.getByText(/Мастера в Казань скоро появятся/)).toBeInTheDocument()
    expect(screen.queryByTestId('empty-reset')).toBeNull()

    const notify = screen.getByTestId('empty-notify')
    expect(notify).toHaveTextContent('Сообщить, когда появятся мастера')
    expect(notify.className).toContain('bg-primary') // primary CTA when the city has no supply at all
    await user.click(notify)
    expect(onNotify).toHaveBeenCalledTimes(1)
  })

  it('renders no action row when the funnel gets no handlers (pure informational)', () => {
    render(<CatalogEmptyState reason="no_supply" cityName="Сочи" />)
    expect(screen.queryByTestId('empty-notify')).toBeNull()
    expect(screen.queryByTestId('empty-reset')).toBeNull()
    expect(screen.queryByTestId('empty-browse-all')).toBeNull()
  })
})

describe('CatalogEmptyState — search suggestions', () => {
  it('no_results: «did you mean» surfaces the matched category and applies it on tap', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    const onPickSuggestion = vi.fn()
    const { container } = render(
      <CatalogEmptyState
        reason="no_results"
        cityName="Москва"
        query="маник"
        onReset={onReset}
        onPickSuggestion={onPickSuggestion}
      />,
    )

    // «маник» → Маникюр — surfaced as a tappable chip.
    const manicure = screen.getByTestId('empty-suggestion-MANICURE')
    expect(manicure).toHaveTextContent('Маникюр')

    // A useful set of chips, not just the single match (popular fill follows).
    expect(container.querySelectorAll('[data-testid^="empty-suggestion-"]').length).toBeGreaterThanOrEqual(4)

    await user.click(manicure)
    expect(onPickSuggestion).toHaveBeenCalledTimes(1)
    expect(onPickSuggestion).toHaveBeenCalledWith('MANICURE')
    // Recovering the search must NOT also fire the reset funnel.
    expect(onReset).not.toHaveBeenCalled()
  })

  it('no_results: falls back to popular categories when the query matches nothing', () => {
    const { container } = render(
      <CatalogEmptyState
        reason="no_results"
        cityName="Москва"
        query="цуйфячыв"
        onPickSuggestion={vi.fn()}
      />,
    )
    expect(screen.getByTestId('empty-suggestions')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-testid^="empty-suggestion-"]').length).toBeGreaterThanOrEqual(4)
  })

  it('no_results: excludes the already-active category from the suggestions', () => {
    render(
      <CatalogEmptyState
        reason="no_results"
        cityName="Москва"
        query="маник"
        activeCategory="MANICURE"
        onPickSuggestion={vi.fn()}
      />,
    )
    // MANICURE is active → never re-suggested; another category leads instead.
    expect(screen.queryByTestId('empty-suggestion-MANICURE')).toBeNull()
    expect(screen.getByTestId('empty-suggestions')).toBeInTheDocument()
  })

  it('no_results: suggestions are opt-in — hidden when the page wires no handler', () => {
    render(
      <CatalogEmptyState reason="no_results" cityName="Москва" query="маник" onReset={vi.fn()} />,
    )
    expect(screen.queryByTestId('empty-suggestions')).toBeNull()
  })

  it('no_supply: never renders search suggestions (nothing to filter into)', () => {
    const onPickSuggestion = vi.fn()
    render(
      <CatalogEmptyState
        reason="no_supply"
        cityName="Казань"
        query="маник"
        onNotify={vi.fn()}
        onPickSuggestion={onPickSuggestion}
      />,
    )
    expect(screen.queryByTestId('empty-suggestions')).toBeNull()
    expect(screen.queryByTestId('empty-suggestion-MANICURE')).toBeNull()
    expect(onPickSuggestion).not.toHaveBeenCalled()
    // The no_supply funnel itself is unaffected.
    expect(screen.getByTestId('empty-notify')).toBeInTheDocument()
  })
})
