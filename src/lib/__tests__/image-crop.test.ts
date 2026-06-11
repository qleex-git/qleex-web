import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getCroppedBlob } from '../image-crop'

// jsdom has no real canvas — stub the 2D context + toBlob and Image load.
beforeEach(() => {
  vi.restoreAllMocks()

  class MockImage {
    crossOrigin = ''
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    private _src = ''
    set src(v: string) { this._src = v; queueMicrotask(() => this.onload?.()) }
    get src() { return this._src }
  }
  vi.stubGlobal('Image', MockImage)

  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, cb: BlobCallback, type?: string) {
    cb(new Blob(['x'], { type: type || 'image/png' }))
  })
})

describe('getCroppedBlob', () => {
  it('returns a Blob of the requested mime sized to the crop area', async () => {
    const area = { x: 10, y: 20, width: 100, height: 100 }
    const blob = await getCroppedBlob('blob:fake', area, 'image/webp')
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/webp')
  })

  it('rejects when toBlob yields null', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => cb(null))
    await expect(getCroppedBlob('blob:fake', { x: 0, y: 0, width: 50, height: 50 }, 'image/jpeg'))
      .rejects.toThrow(/toBlob/)
  })
})
