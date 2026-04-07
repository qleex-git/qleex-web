import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import React from 'react'

const mockBack = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: mockBack, push: vi.fn() }),
}))

vi.mock('@/hooks/useRequireAuth', () => ({ useRequireAuth: vi.fn() }))

const mockRevokeMutate = vi.fn()
vi.mock('@/hooks/useDevices', () => ({
  useDevices: vi.fn(),
  useRevokeDevice: () => ({ mutate: mockRevokeMutate, isPending: false }),
}))

vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn() }) }))

import DevicesPage from '../page'
import { useDevices } from '@/hooks/useDevices'

const mockUseDevices = vi.mocked(useDevices)

beforeEach(() => {
  vi.clearAllMocks()
})

const device1 = {
  id: 'd1',
  deviceId: 'dev-abc',
  platform: 'WEB',
  deviceName: 'Chrome на Windows',
  trustStatus: 'TRUSTED',
  trustedAt: '2026-01-01T00:00:00Z',
  trustExpiresAt: '2026-07-01T00:00:00Z',
}

const device2 = {
  id: 'd2',
  deviceId: 'dev-xyz',
  platform: 'ANDROID',
  trustStatus: 'TRUSTED',
  trustedAt: '2026-02-01T00:00:00Z',
}

describe('DevicesPage', () => {
  it('shows loading state', () => {
    mockUseDevices.mockReturnValue({ data: [], isLoading: true } as never)

    render(<DevicesPage />)

    const skeletons = document.querySelectorAll('.animate-pulse')
    expect(skeletons.length).toBeGreaterThan(0)
  })

  it('shows empty state when no devices', () => {
    mockUseDevices.mockReturnValue({ data: [], isLoading: false } as never)

    render(<DevicesPage />)

    expect(screen.getByText('Нет доверенных устройств')).toBeInTheDocument()
  })

  it('shows device list', () => {
    mockUseDevices.mockReturnValue({ data: [device1, device2], isLoading: false } as never)

    render(<DevicesPage />)

    expect(screen.getByText('Chrome на Windows')).toBeInTheDocument()
    // device2 has no deviceName, falls back to PLATFORM_LABELS['ANDROID'] = 'Android'
    expect(screen.getByText('Android')).toBeInTheDocument()
  })

  it('revoke device calls mutation', () => {
    mockUseDevices.mockReturnValue({ data: [device1], isLoading: false } as never)

    render(<DevicesPage />)

    // Click the trash button (only one device → one button)
    const revokeBtn = document.querySelector('.text-state-error') as HTMLElement
    fireEvent.click(revokeBtn)

    expect(mockRevokeMutate).toHaveBeenCalledWith('d1', expect.objectContaining({
      onSuccess: expect.any(Function),
      onError: expect.any(Function),
    }))
  })
})
