import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CatalogEmptyState } from '../CatalogEmptyState'

describe('CatalogEmptyState — funnel', () => {
  it('no_results: surfaces the query, wires «Сбросить фильтры» + «Все города», hides notify', async () => {
    const user = userEvent.setup()
    const onReset = vi.fn()
    const onBrowseAllCities = vi.fn()
    render(
      <CatalogEmptyState
        reason="no_results"
        cityName="Москва"
        query="брови"
        onReset={onReset}
        onBrowseAllCities={onBrowseAllCities}
      />,
    )

    expect(screen.getByText(/По запросу «брови»/)).toBeInTheDocument()
    expect(screen.queryByTestId('empty-notify')).toBeNull()

    await user.click(screen.getByTestId('empty-reset'))
    expect(onReset).toHaveBeenCalledTimes(1)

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
