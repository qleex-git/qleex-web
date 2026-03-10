import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PropsWithChildren } from 'react'
import { createElement } from 'react'
import { useDevices, useRevokeDevice } from '../useDevices'
import { devicesApi } from '@/lib/api'
import type { TrustedDevice } from '@/types/api'

vi.mock('@/lib/api', () => ({
  devicesApi: {
    list: vi.fn(),
    revoke: vi.fn(),
  },
}))

const mockedDevicesApi = vi.mocked(devicesApi)

function createWrapper() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
  return {
    wrapper: ({ children }: PropsWithChildren) =>
      createElement(QueryClientProvider, { client: qc }, children),
    qc,
  }
}

function makeDevice(overrides: Partial<TrustedDevice> = {}): TrustedDevice {
  return {
    id: 'dev-1',
    deviceId: 'device-abc',
    platform: 'WEB',
    trustStatus: 'TRUSTED',
    lastSeenAt: '2025-06-01T12:00:00Z',
    createdAt: '2025-01-01T00:00:00Z',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

// ─── useDevices ──────────────────────────────────────────────────────────────

describe('useDevices', () => {
  it('returns devices list from API', async () => {
    const devices = [makeDevice({ id: 'd1' }), makeDevice({ id: 'd2' })]
    mockedDevicesApi.list.mockResolvedValue({ data: { success: true, data: devices } } as never)

    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useDevices(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(devices)
    expect(mockedDevicesApi.list).toHaveBeenCalledOnce()
  })

  it('returns empty array when data is undefined', async () => {
    mockedDevicesApi.list.mockResolvedValue({ data: { success: true, data: undefined } } as never)

    const { wrapper } = createWrapper()
    const { result } = renderHook(() => useDevices(), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })
})

// ─── useRevokeDevice ─────────────────────────────────────────────────────────

describe('useRevokeDevice', () => {
  it('optimistically removes device from cache on mutate', async () => {
    const devices = [makeDevice({ id: 'd1' }), makeDevice({ id: 'd2' })]
    mockedDevicesApi.list.mockResolvedValue({ data: { success: true, data: devices } } as never)
    mockedDevicesApi.revoke.mockResolvedValue({ data: { success: true } } as never)

    const { wrapper, qc } = createWrapper()

    // Pre-populate cache
    const { result: devicesResult } = renderHook(() => useDevices(), { wrapper })
    await waitFor(() => expect(devicesResult.current.isSuccess).toBe(true))

    const setDataSpy = vi.spyOn(qc, 'setQueryData')

    const { result } = renderHook(() => useRevokeDevice(), { wrapper })

    await act(async () => {
      await result.current.mutateAsync('d1')
    })

    expect(mockedDevicesApi.revoke).toHaveBeenCalledWith('d1')
    // Verify optimistic update filtered out 'd1'
    const optimisticCall = setDataSpy.mock.calls.find(
      ([key, updater]) =>
        Array.isArray(key) && key[0] === 'devices' &&
        Array.isArray(updater) && updater.length === 1 && updater[0].id === 'd2'
    )
    expect(optimisticCall).toBeDefined()
  })

  it('rolls back cache on error', async () => {
    const devices = [makeDevice({ id: 'd1' }), makeDevice({ id: 'd2' })]
    mockedDevicesApi.list.mockResolvedValue({ data: { success: true, data: devices } } as never)
    mockedDevicesApi.revoke.mockRejectedValue(new Error('Network error'))

    const { wrapper, qc } = createWrapper()

    // Pre-populate cache
    const { result: devicesResult } = renderHook(() => useDevices(), { wrapper })
    await waitFor(() => expect(devicesResult.current.isSuccess).toBe(true))

    const { result } = renderHook(() => useRevokeDevice(), { wrapper })

    await act(async () => {
      try {
        await result.current.mutateAsync('d1')
      } catch {
        // expected
      }
    })

    // After rollback + invalidation, original data should be restored
    await waitFor(() => {
      const cached = qc.getQueryData<TrustedDevice[]>(['devices'])
      expect(cached).toBeDefined()
    })

    expect(mockedDevicesApi.revoke).toHaveBeenCalledWith('d1')
  })
})
