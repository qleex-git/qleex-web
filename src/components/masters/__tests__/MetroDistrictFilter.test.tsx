import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import type { LandmarkOption, LandmarkType } from '@/hooks/useLandmarkOptions'

// ── Mock the landmark options hook (per-type data injected per test) ──────────
const landmarkData: Record<LandmarkType, LandmarkOption[]> = {
  METRO: [],
  DISTRICT: [],
}

vi.mock('@/hooks/useLandmarkOptions', () => ({
  useLandmarkOptions: (type: LandmarkType) => ({ data: landmarkData[type] }),
}))

// ── Mock ResponsiveSheet: render children only when open (no drawer/dialog) ───
vi.mock('@/components/shared/ResponsiveSheet', () => ({
  ResponsiveSheet: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="sheet">{children}</div> : null,
}))

import { MetroDistrictFilter } from '../MetroDistrictFilter'

function setLandmarks(metro: string[], district: string[]) {
  landmarkData.METRO = metro.map((name) => ({ name }))
  landmarkData.DISTRICT = district.map((name) => ({ name }))
}

describe('MetroDistrictFilter', () => {
  const onChange = vi.fn()

  beforeEach(() => {
    onChange.mockClear()
    setLandmarks([], [])
  })

  it('renders nothing when both option lists are empty', () => {
    const { container } = render(
      <MetroDistrictFilter metro={null} district={null} onChange={onChange} />,
    )
    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByTestId('metro-district-filter')).not.toBeInTheDocument()
  })

  it('renders the trigger when options exist', () => {
    setLandmarks(['Арбатская', 'Сокол'], ['Хамовники'])
    render(<MetroDistrictFilter metro={null} district={null} onChange={onChange} />)
    const trigger = screen.getByTestId('metro-district-filter')
    expect(trigger).toBeInTheDocument()
    expect(trigger).toHaveTextContent('Метро и район')
  })

  it('shows the current metro selection in the trigger label', () => {
    setLandmarks(['Арбатская'], ['Хамовники'])
    render(<MetroDistrictFilter metro="Арбатская" district={null} onChange={onChange} />)
    expect(screen.getByTestId('metro-district-filter')).toHaveTextContent('м. Арбатская')
  })

  it('opening the sheet shows the metro options', () => {
    setLandmarks(['Арбатская', 'Сокол'], ['Хамовники'])
    render(<MetroDistrictFilter metro={null} district={null} onChange={onChange} />)
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-filter'))
    })
    expect(screen.getByTestId('sheet')).toBeInTheDocument()
    expect(screen.getByTestId('metro-district-option-Арбатская')).toBeInTheDocument()
    expect(screen.getByTestId('metro-district-option-Сокол')).toBeInTheDocument()
  })

  it('selecting a metro calls onChange with {metro, district:null}', () => {
    setLandmarks(['Арбатская', 'Сокол'], ['Хамовники'])
    render(<MetroDistrictFilter metro={null} district={null} onChange={onChange} />)
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-filter'))
    })
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-option-Сокол'))
    })
    expect(onChange).toHaveBeenCalledWith({ metro: 'Сокол', district: null })
  })

  it('toggling to Район and selecting sets district and clears metro', () => {
    setLandmarks(['Арбатская'], ['Хамовники', 'Тверской'])
    render(<MetroDistrictFilter metro="Арбатская" district={null} onChange={onChange} />)
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-filter'))
    })
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-tab-DISTRICT'))
    })
    expect(screen.getByTestId('metro-district-option-Тверской')).toBeInTheDocument()
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-option-Тверской'))
    })
    expect(onChange).toHaveBeenCalledWith({ district: 'Тверской', metro: null })
  })

  it('Сбросить clears both metro and district', () => {
    setLandmarks(['Арбатская'], ['Хамовники'])
    render(<MetroDistrictFilter metro="Арбатская" district={null} onChange={onChange} />)
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-filter'))
    })
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-reset'))
    })
    expect(onChange).toHaveBeenCalledWith({ metro: null, district: null })
  })

  it('filters options by the search query', () => {
    setLandmarks(['Арбатская', 'Сокол', 'Аэропорт'], ['Хамовники'])
    render(<MetroDistrictFilter metro={null} district={null} onChange={onChange} />)
    act(() => {
      fireEvent.click(screen.getByTestId('metro-district-filter'))
    })
    act(() => {
      fireEvent.change(screen.getByLabelText('Поиск станции метро'), { target: { value: 'сокол' } })
    })
    expect(screen.getByTestId('metro-district-option-Сокол')).toBeInTheDocument()
    expect(screen.queryByTestId('metro-district-option-Арбатская')).not.toBeInTheDocument()
  })
})
