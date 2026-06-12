import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../api', () => ({
  mastersApi: { getPresignedUploadUrl: vi.fn() },
}))

import { validateImageFile, uploadImageToS3 } from '../upload-api'
import { mastersApi } from '../api'

const mockGetPresign = vi.mocked(mastersApi.getPresignedUploadUrl)

function makeFile(name = 'photo.jpg', type = 'image/jpeg', size = 1024) {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

describe('validateImageFile', () => {
  it('accepts allowed image types', () => {
    expect(validateImageFile(makeFile('a.jpg', 'image/jpeg'))).toBeNull()
    expect(validateImageFile(makeFile('a.png', 'image/png'))).toBeNull()
    expect(validateImageFile(makeFile('a.webp', 'image/webp'))).toBeNull()
  })

  it('rejects disallowed types', () => {
    expect(validateImageFile(makeFile('a.pdf', 'application/pdf'))).toContain('форматы')
    expect(validateImageFile(makeFile('a.svg', 'image/svg+xml'))).toContain('форматы')
    expect(validateImageFile(makeFile('a.gif', 'image/gif'))).toContain('форматы')
  })

  it('rejects files larger than 20 MB', () => {
    const tooBig = makeFile('big.jpg', 'image/jpeg', 21 * 1024 * 1024)
    expect(validateImageFile(tooBig)).toContain('20 МБ')
  })

  it('accepts files exactly at 20 MB', () => {
    const atLimit = makeFile('limit.jpg', 'image/jpeg', 20 * 1024 * 1024)
    expect(validateImageFile(atLimit)).toBeNull()
  })
})

describe('uploadImageToS3', () => {
  beforeEach(() => {
    mockGetPresign.mockReset()
    vi.stubGlobal('fetch', vi.fn())
  })

  it('uploads to presigned URL with correct headers and returns publicUrl + key', async () => {
    mockGetPresign.mockResolvedValue({
      data: { data: { uploadUrl: 'https://storage.yandexcloud.net/qleex/upload', publicUrl: 'https://cdn/x.jpg', key: 'photos/x.jpg' } },
    } as never)
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockResolvedValue({ ok: true } as Response)

    const file = makeFile()
    const result = await uploadImageToS3(file)

    expect(result).toEqual({ publicUrl: 'https://cdn/x.jpg', key: 'photos/x.jpg' })
    expect(mockGetPresign).toHaveBeenCalledWith('image/jpeg', 1024)
    expect(fetchMock).toHaveBeenCalledWith(
      'https://storage.yandexcloud.net/qleex/upload',
      expect.objectContaining({
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': 'image/jpeg' },
      }),
    )
  })

  it('throws when S3 PUT fails', async () => {
    mockGetPresign.mockResolvedValue({
      data: { data: { uploadUrl: 'https://storage.yandexcloud.net/qleex/upload', publicUrl: 'https://cdn/x.jpg', key: 'k' } },
    } as never)
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 403, statusText: 'Forbidden' } as Response)

    await expect(uploadImageToS3(makeFile())).rejects.toThrow('Upload failed: 403 Forbidden')
  })
})
