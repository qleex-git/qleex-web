import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

vi.mock('@/lib/upload-api', () => ({
  uploadImageToS3: vi.fn(),
  validateImageFile: vi.fn(),
}))

import { useUpload } from '../useUpload'
import { uploadImageToS3, validateImageFile } from '@/lib/upload-api'

const mockUpload = vi.mocked(uploadImageToS3)
const mockValidate = vi.mocked(validateImageFile)

function makeFile(name = 'photo.jpg', type = 'image/jpeg', size = 1024) {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('useUpload', () => {
  beforeEach(() => {
    mockUpload.mockReset()
    mockValidate.mockReset()
  })

  it('initial state: not uploading, no error', () => {
    const { result } = renderHook(() => useUpload())
    expect(result.current.isUploading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('returns upload result on success', async () => {
    mockValidate.mockReturnValue(null)
    mockUpload.mockResolvedValue({ publicUrl: 'https://cdn/x.jpg', key: 'photos/x' })

    const { result } = renderHook(() => useUpload())
    let returned: { publicUrl: string; key: string } | undefined
    await act(async () => {
      returned = await result.current.upload(makeFile())
    })

    expect(returned).toEqual({ publicUrl: 'https://cdn/x.jpg', key: 'photos/x' })
    expect(result.current.isUploading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('sets error and throws when validation fails', async () => {
    mockValidate.mockReturnValue('Файл слишком большой')

    const { result } = renderHook(() => useUpload())
    await act(async () => {
      try {
        await result.current.upload(makeFile('big.jpg', 'image/jpeg', 999_999_999))
      } catch { /* expected */ }
    })

    expect(result.current.error).toBe('Файл слишком большой')
    expect(mockUpload).not.toHaveBeenCalled()
  })

  it('sets error when upload network fails', async () => {
    mockValidate.mockReturnValue(null)
    mockUpload.mockRejectedValue(new Error('Network down'))

    const { result } = renderHook(() => useUpload())
    await act(async () => {
      try { await result.current.upload(makeFile()) } catch { /* expected */ }
    })

    expect(result.current.error).toBe('Network down')
    expect(result.current.isUploading).toBe(false)
  })

  it('handles non-Error rejection with fallback message', async () => {
    mockValidate.mockReturnValue(null)
    mockUpload.mockRejectedValue('something weird')

    const { result } = renderHook(() => useUpload())
    await act(async () => {
      try { await result.current.upload(makeFile()) } catch { /* expected */ }
    })

    expect(result.current.error).toBe('Ошибка загрузки')
  })

  it('clears previous error on retry', async () => {
    mockValidate.mockReturnValue(null)
    mockUpload.mockRejectedValueOnce(new Error('first fail'))
    mockUpload.mockResolvedValueOnce({ publicUrl: 'https://cdn/y.jpg', key: 'photos/y' })

    const { result } = renderHook(() => useUpload())
    await act(async () => {
      try { await result.current.upload(makeFile()) } catch { /* expected */ }
    })
    expect(result.current.error).toBe('first fail')

    await act(async () => {
      await result.current.upload(makeFile())
    })
    expect(result.current.error).toBeNull()
  })
})
