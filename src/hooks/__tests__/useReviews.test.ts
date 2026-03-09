import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/lib/api', () => ({
  reviewsApi: {
    getForMaster: vi.fn(),
    getMyReviews: vi.fn(),
    replyToReview: vi.fn(),
  },
}))

import { useMasterReviews, useMyReviews } from '../useReviews'
import { reviewsApi } from '@/lib/api'

const mockGetForMaster = vi.mocked(reviewsApi.getForMaster)
const mockGetMyReviews = vi.mocked(reviewsApi.getMyReviews)

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, children)
}

beforeEach(() => vi.clearAllMocks())

const reviewData = {
  id: 'r1',
  clientId: 'c1',
  clientName: 'Иван',
  rating: 5,
  text: 'Отлично!',
  serviceName: 'Стрижка',
  masterReply: null,
  masterReplyAt: null,
  createdAt: '2025-01-01T00:00:00Z',
}

describe('useMasterReviews', () => {
  it('fetches reviews for master', async () => {
    mockGetForMaster.mockResolvedValue({ data: { success: true, data: [reviewData] } } as never)

    const { result } = renderHook(() => useMasterReviews('m1'), { wrapper })

    await waitFor(() => {
      expect(result.current.data).toEqual([reviewData])
    })
  })

  it('returns empty array when no data', async () => {
    mockGetForMaster.mockResolvedValue({ data: { success: true, data: null } } as never)

    const { result } = renderHook(() => useMasterReviews('m1'), { wrapper })

    await waitFor(() => {
      expect(result.current.data).toEqual([])
    })
  })

  it('disabled when no masterId', () => {
    const { result } = renderHook(() => useMasterReviews(''), { wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(mockGetForMaster).not.toHaveBeenCalled()
  })
})

describe('useMyReviews', () => {
  it('fetches master reviews', async () => {
    mockGetMyReviews.mockResolvedValue({ data: { success: true, data: [reviewData] } } as never)

    const { result } = renderHook(() => useMyReviews(), { wrapper })

    await waitFor(() => {
      expect(result.current.data).toEqual([reviewData])
    })
    expect(mockGetMyReviews).toHaveBeenCalled()
  })
})
