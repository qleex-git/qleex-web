import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { MasterAddressResult } from '@/components/master/MasterAddressPicker'

// Mock the map picker (maplibre/canvas don't run in jsdom). Expose a button that
// emits a full result (address + coords), so we can drive the SNAP flow.
const pickerProps = vi.hoisted(() => ({ last: {} as Record<string, unknown> }))
vi.mock('@/components/master/MasterAddressPicker', () => ({
  MasterAddressPicker: (props: { onChange: (r: MasterAddressResult) => void }) => {
    pickerProps.last = props as unknown as Record<string, unknown>
    return (
      <button
        type="button"
        data-testid="mock-pick"
        onClick={() => props.onChange({
          address: 'ул. Тверская, д. 1',
          lat: 55.76, lng: 37.61,
          precisionLevel: 'EXACT', geoSource: 'DADATA',
        })}
      >
        pick
      </button>
    )
  },
}))

const mockVerify = vi.fn()
vi.mock('@/lib/admin-api', () => ({
  adminApi: { verifyMasterAddress: (...a: unknown[]) => mockVerify(...a) },
  handleStaffError: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { AddressVerifyCard } from '../AddressVerifyCard'

const profile = {
  id: 'm1', displayName: 'Анна', city: 'Москва', bio: null, avatarUrl: null, slug: null,
  isActive: true, moderationStatus: 'APPROVED' as const, moderationReasonNote: null,
  profileCompleteness: 50, address: 'старый адрес', shortAddress: null,
  latitude: null, longitude: null, geoSource: null, precisionLevel: 'NONE',
  addressVerification: 'NEEDS_VERIFICATION' as const, landmark: null, serviceRadiusKm: null,
}

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => { mockVerify.mockReset().mockResolvedValue({ data: { data: {} } }) })

describe('AddressVerifyCard — Исправить адрес (SNAP)', () => {
  // The admin host sends `Permissions-Policy: geolocation=()`, so a visible
  // geolocate control could only ever prompt the operator and then fail. It is
  // also meaningless here: the operator is fixing SOMEONE ELSE'S address.
  it('hides the geolocate control in the admin console', async () => {
    render(<AddressVerifyCard masterId="m1" profile={profile} canModerate />, { wrapper })
    fireEvent.click(screen.getByRole('button', { name: 'Исправить адрес' }))

    expect(pickerProps.last.showGeolocate).toBe(false)
  })

  it('sends address + coordinates on SNAP', async () => {
    render(<AddressVerifyCard masterId="m1" profile={profile} canModerate />, { wrapper })

    fireEvent.click(screen.getByRole('button', { name: 'Исправить адрес' }))
    // Pick an address+point from the (mocked) map picker.
    await act(async () => { fireEvent.click(screen.getByTestId('mock-pick')) })
    fireEvent.change(screen.getByLabelText('Причина'), { target: { value: 'ручная правка адреса' } })

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(mockVerify).toHaveBeenCalled())
    expect(mockVerify).toHaveBeenCalledWith('m1', expect.objectContaining({
      action: 'SNAP',
      address: 'ул. Тверская, д. 1',
      latitude: 55.76,
      longitude: 37.61,
    }))
  })

  it('disables Save until a point is picked', async () => {
    render(<AddressVerifyCard masterId="m1" profile={profile} canModerate />, { wrapper })
    fireEvent.click(screen.getByRole('button', { name: 'Исправить адрес' }))
    fireEvent.change(screen.getByLabelText('Причина'), { target: { value: 'причина без точки' } })
    // No point chosen yet → Save disabled.
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled()
  })

  it('after the address is confirmed, explains the reason is required instead of a silent disabled Save', async () => {
    render(<AddressVerifyCard masterId="m1" profile={profile} canModerate />, { wrapper })
    fireEvent.click(screen.getByRole('button', { name: 'Исправить адрес' }))
    await act(async () => { fireEvent.click(screen.getByTestId('mock-pick')) })

    // Address + point are set but the reason is still empty → Save stays disabled WITH a hint.
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeDisabled()
    expect(screen.getByText(/Укажите причину/i)).toBeInTheDocument()

    // Filling the reason clears the hint and enables Save.
    fireEvent.change(screen.getByLabelText('Причина'), { target: { value: 'ручная правка' } })
    expect(screen.queryByText(/Укажите причину/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Сохранить' })).toBeEnabled()
  })
})
