import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

vi.mock('@/lib/api', () => ({
  mastersApi: {
    listVisitPhotos: vi.fn(),
    requestPhotoUpload: vi.fn(),
    confirmPhotoUpload: vi.fn(),
    deleteVisitPhoto: vi.fn(),
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { useVisitPhotos, useUploadVisitPhoto, useDeleteVisitPhoto } from '../useVisitPhotos'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'

let qc: QueryClient
function wrapper({ children }: { children: React.ReactNode }) {
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => {
  vi.clearAllMocks()
  qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  vi.stubGlobal('fetch', vi.fn())
})

const mkResp = (data: unknown) => ({ data: { data } } as never)

describe('useVisitPhotos', () => {
  it('disabled when clientId is empty', () => {
    const { result } = renderHook(() => useVisitPhotos(''), { wrapper })
    expect(result.current.fetchStatus).toBe('idle')
  })

  it('fetches photos for client', async () => {
    vi.mocked(mastersApi.listVisitPhotos).mockResolvedValue(mkResp([{ id: 'p1' }]))
    const { result } = renderHook(() => useVisitPhotos('c1'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(mastersApi.listVisitPhotos).toHaveBeenCalledWith('c1', undefined)
  })

  it('forwards optional bookingId to api', async () => {
    vi.mocked(mastersApi.listVisitPhotos).mockResolvedValue(mkResp([]))
    renderHook(() => useVisitPhotos('c1', 'b1'), { wrapper })
    await waitFor(() => expect(mastersApi.listVisitPhotos).toHaveBeenCalledWith('c1', 'b1'))
  })

  it('returns empty array when data null', async () => {
    vi.mocked(mastersApi.listVisitPhotos).mockResolvedValue(mkResp(null))
    const { result } = renderHook(() => useVisitPhotos('c1'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })
})

describe('useUploadVisitPhoto', () => {
  it('runs full 3-step upload pipeline on success', async () => {
    vi.mocked(mastersApi.requestPhotoUpload).mockResolvedValue(
      mkResp({ uploadUrl: 'https://storage.yandexcloud.net/qleex/upload', photoId: 'p1' }),
    )
    vi.mocked(fetch).mockResolvedValue({ ok: true } as Response)
    vi.mocked(mastersApi.confirmPhotoUpload).mockResolvedValue({} as never)

    const file = new File(['x'], 'test.jpg', { type: 'image/jpeg' })
    const { result } = renderHook(() => useUploadVisitPhoto(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ clientId: 'c1', bookingId: 'b1', type: 'BEFORE', file })
    })

    expect(mastersApi.requestPhotoUpload).toHaveBeenCalledWith('c1', {
      bookingId: 'b1', type: 'BEFORE', contentType: 'image/jpeg',
    })
    expect(fetch).toHaveBeenCalledWith('https://storage.yandexcloud.net/qleex/upload', expect.objectContaining({ method: 'PUT' }))
    expect(mastersApi.confirmPhotoUpload).toHaveBeenCalledWith('c1', 'p1')
    expect(toast.success).toHaveBeenCalledWith('Фото загружено')
  })

  it('shows error toast when S3 PUT fails', async () => {
    vi.mocked(mastersApi.requestPhotoUpload).mockResolvedValue(
      mkResp({ uploadUrl: 'https://storage.yandexcloud.net/qleex/upload', photoId: 'p1' }),
    )
    vi.mocked(fetch).mockResolvedValue({ ok: false } as Response)

    const file = new File(['x'], 'test.jpg', { type: 'image/jpeg' })
    const { result } = renderHook(() => useUploadVisitPhoto(), { wrapper })
    await act(async () => {
      try {
        await result.current.mutateAsync({ clientId: 'c1', bookingId: 'b1', type: 'BEFORE', file })
      } catch { /* expected */ }
    })

    expect(toast.error).toHaveBeenCalledWith('Не удалось загрузить фото. Попробуйте ещё раз')
    expect(mastersApi.confirmPhotoUpload).not.toHaveBeenCalled()
  })
})

describe('useDeleteVisitPhoto', () => {
  it('deletes and shows success toast', async () => {
    vi.mocked(mastersApi.deleteVisitPhoto).mockResolvedValue({} as never)

    const { result } = renderHook(() => useDeleteVisitPhoto(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ clientId: 'c1', photoId: 'p1' })
    })

    expect(mastersApi.deleteVisitPhoto).toHaveBeenCalledWith('c1', 'p1')
    expect(toast.success).toHaveBeenCalledWith('Фото удалено')
  })
})
