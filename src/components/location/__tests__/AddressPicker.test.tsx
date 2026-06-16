import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/lib/location/useMapReverse', () => ({
  HOUSE_ZOOM: 17,
  useMapReverse: () => ({
    mapRef: { current: null },
    initialCenter: { lat: 55, lng: 37 },
    preview: { address: 'ул. Тверская, д. 5', coords: { lat: 55.76, lng: 37.6 }, precision: 'EXACT', geoSource: 'DADATA', landmark: 'м. Тверская', fiasId: 'fias-1', kladrId: 'kladr-1' },
    ui: { lifted: false, zoomTooFar: false, reverseBusy: false, reverseFailed: false },
    isRequesting: false,
    handleSearchChange: vi.fn(),
    handleMoveStart: vi.fn(),
    handleMoveEnd: vi.fn(),
    handleMapTap: vi.fn(),
    handleGeolocate: vi.fn(),
    handleMapLoad: vi.fn(),
    setManualName: vi.fn(),
  }),
}))
vi.mock('@/components/shared/LazyMapView', () => ({ LazyMapView: () => <div data-testid="map" /> }))
vi.mock('@/components/master/AddressInput', () => ({ AddressInput: () => <input aria-label="search" /> }))
vi.mock('@/components/location/picker/ArrivalDetailsForm', () => ({ ArrivalDetailsForm: () => <div data-testid="arrival" /> }))
vi.mock('@/components/location/SavedAddressChip', () => ({ SavedAddressChip: (p: { address?: string }) => <button data-testid="chip">{p.address}</button> }))
vi.mock('@/lib/location/entrances', () => ({ useBuildingEntrances: () => [] }))
vi.mock('@/hooks/useSavedAddresses', () => ({ useSavedAddresses: () => ({ data: [] }) }))
vi.mock('@/stores/useRecentAddresses', () => ({
  useRecentAddresses: (sel: (s: { recents: unknown[]; add: () => void }) => unknown) => sel({ recents: [], add: vi.fn() }),
}))
const trackOpened = vi.fn()
const trackConfirmed = vi.fn()
vi.mock('@/lib/location/analytics', () => ({
  trackLocationPickerOpened: (a: unknown) => trackOpened(a),
  trackLocationPickerMethod: vi.fn(),
  trackLocationPickerConfirmed: (a: unknown) => trackConfirmed(a),
  trackSavedAddressUsed: vi.fn(),
}))

const { AddressPicker } = await import('../AddressPicker')

describe('AddressPicker — unified', () => {
  it('master mode commits a public Location with coords, no access notes', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<AddressPicker mode="master" onConfirm={onConfirm} />)

    expect(screen.queryByTestId('arrival')).not.toBeInTheDocument() // no notes for master
    await user.click(screen.getByRole('button', { name: /Подтвердить адрес/i }))

    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      displayAddress: 'ул. Тверская, д. 5',
      lat: 55.76, lng: 37.6,
      precisionLevel: 'EXACT',
      geoSource: 'DADATA',
      isPubliclyVisible: true,
      accessNotes: undefined,
      landmarkFallback: 'м. Тверская',
      fiasId: 'fias-1',   // canonical ids forwarded to the upsert
      kladrId: 'kladr-1',
    }))
  })

  it('fires funnel analytics (opened on mount, confirmed on confirm) when context is set', async () => {
    trackOpened.mockClear()
    trackConfirmed.mockClear()
    const user = userEvent.setup({ delay: null })
    render(<AddressPicker mode="client" context="client_saved_addresses" onConfirm={vi.fn()} />)

    expect(trackOpened).toHaveBeenCalledWith({ context: 'client_saved_addresses' })
    await user.click(screen.getByRole('button', { name: /Подтвердить адрес/i }))
    expect(trackConfirmed).toHaveBeenCalledWith(expect.objectContaining({
      context: 'client_saved_addresses', method: 'dadata', precisionLevel: 'EXACT',
    }))
  })

  it('client mode forwards a typed nickname (title) on confirm', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<AddressPicker mode="client" onConfirm={onConfirm} />)

    await user.type(screen.getByLabelText('Название адреса'), 'Дача')
    await user.click(screen.getByRole('button', { name: /Подтвердить адрес/i }))

    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Дача' }))
  })

  it('master mode never sets a title (nickname is client-only)', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<AddressPicker mode="master" onConfirm={onConfirm} />)
    expect(screen.queryByLabelText('Название адреса')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Подтвердить адрес/i }))
    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({ title: undefined }))
  })

  it('re-attaches cityHint to displayAddress while keeping shortAddress city-less', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<AddressPicker mode="salon" cityHint="Москва" onConfirm={onConfirm} />)

    await user.click(screen.getByRole('button', { name: /Подтвердить адрес/i }))

    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      displayAddress: 'Москва, ул. Тверская, д. 5', // canonical (public listing / de-dup)
      shortAddress: 'ул. Тверская, д. 5',           // city-less for chips
      isPubliclyVisible: true,                       // salon = public business
      accessNotes: {},                               // salon has the arrival-notes form
    }))
  })

  it('client mode commits a PRIVATE Location WITHOUT arrival details (address only)', async () => {
    const onConfirm = vi.fn()
    const user = userEvent.setup({ delay: null })
    render(<AddressPicker mode="client" onConfirm={onConfirm} />)

    // Clients store only the address — no arrival-details form, no accessNotes.
    expect(screen.queryByTestId('arrival')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Подтвердить адрес/i }))

    expect(onConfirm).toHaveBeenCalledWith(expect.objectContaining({
      isPubliclyVisible: false, // client addresses never leave the session
      accessNotes: undefined,
    }))
  })
})
