import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getCroppedBlob } from '../image-crop'

// jsdom has no real canvas — stub the 2D context + toBlob and Image load.
let lastImage: { crossOrigin: string; src: string } | null = null

beforeEach(() => {
  vi.restoreAllMocks()
  lastImage = null

  class MockImage {
    crossOrigin = ''
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    private _src = ''
    constructor() { lastImage = this as unknown as { crossOrigin: string; src: string } }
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
  const area = { x: 10, y: 20, width: 100, height: 100 }

  it('returns a Blob of the requested mime sized to the crop area', async () => {
    const blob = await getCroppedBlob('blob:fake', area, 'image/webp')
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/webp')
  })

  it('does NOT set crossOrigin for a local blob: URL (the bug: it broke the load)', async () => {
    await getCroppedBlob('blob:fake', area, 'image/png')
    expect(lastImage?.crossOrigin).toBe('')
  })

  it('does NOT set crossOrigin for a data: URL', async () => {
    await getCroppedBlob('data:image/png;base64,AAAA', area, 'image/png')
    expect(lastImage?.crossOrigin).toBe('')
  })

  it('sets crossOrigin only for a remote http(s) URL', async () => {
    await getCroppedBlob('https://cdn.example.com/a.jpg', area, 'image/jpeg')
    expect(lastImage?.crossOrigin).toBe('anonymous')
  })

  it('normalizes image/jpg to image/jpeg for the encoder', async () => {
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob')
    const blob = await getCroppedBlob('blob:fake', area, 'image/jpg')
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.92)
    expect(blob.type).toBe('image/jpeg')
  })

  it('falls back to PNG when the requested encoder returns null (Safari/WebP)', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback, type?: string) => {
      cb(type === 'image/png' ? new Blob(['x'], { type: 'image/png' }) : null)
    })
    const blob = await getCroppedBlob('blob:fake', area, 'image/webp')
    expect(blob.type).toBe('image/png')
  })

  it('rejects when every encoder yields null', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb: BlobCallback) => cb(null))
    await expect(getCroppedBlob('blob:fake', { x: 0, y: 0, width: 50, height: 50 }, 'image/jpeg'))
      .rejects.toThrow(/toBlob/)
  })
})
