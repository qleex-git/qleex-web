import type { Area } from 'react-easy-crop'

/**
 * Crop `src` (an object URL or data URL) to `area` (pixel rect from
 * react-easy-crop's onCropComplete) and return a Blob. Used by the avatar
 * crop dialog before the file goes through the normal presigned-upload flow.
 *
 * `mime` should match the source so the upload-host allowlist + magic-byte
 * check stay happy (JPEG/PNG/WebP). Quality 0.92 keeps WebP/JPEG well under the
 * 5 MB cap for an avatar-sized crop.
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

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas toBlob returned null'))),
      mime,
      0.92,
    )
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image for cropping'))
    img.src = src
  })
}
