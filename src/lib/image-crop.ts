import type { Area } from 'react-easy-crop'

/**
 * Crop `src` (an object URL or data URL) to `area` (pixel rect from
 * react-easy-crop's onCropComplete) and return a Blob. Used by the avatar
 * crop dialog before the file goes through the normal presigned-upload flow.
 *
 * The returned Blob's `type` is authoritative — callers must build the File
 * from `blob.type` (not the source file's type), because a `toBlob` encoder
 * fallback (below) can change the format.
 */
export async function getCroppedBlob(src: string, area: Area, mime: string): Promise<Blob> {
  const image = await loadImage(src)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(area.width))
  canvas.height = Math.max(1, Math.round(area.height))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  ctx.drawImage(
    image,
    area.x, area.y, area.width, area.height,
    0, 0, canvas.width, canvas.height,
  )

  // `image/jpg` is a common-but-invalid alias; toBlob only knows `image/jpeg`.
  const requested = mime === 'image/jpg' ? 'image/jpeg' : mime
  // Try the requested encoder; if the browser can't encode it (Safari returns
  // null for image/webp via toBlob), fall back to PNG so cropping still works.
  const blob = (await canvasToBlob(canvas, requested))
    ?? (await canvasToBlob(canvas, 'image/png'))
  if (!blob) throw new Error('Canvas toBlob returned null')
  return blob
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), type, 0.92))
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    // crossOrigin is only needed to keep the canvas un-tainted for REMOTE images.
    // Setting it on a local blob:/data: URL makes the image FAIL to load in several
    // browsers (the synthetic blob response carries no CORS headers) — and this crop
    // flow always feeds a freshly-picked local file, so only opt in for http(s).
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image for cropping'))
    img.src = src
  })
}
