'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Area } from 'react-easy-crop'
import { Camera, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { validateImageFile } from '@/lib/upload-api'
import { getCroppedBlob } from '@/lib/image-crop'
import { useUpload } from '@/hooks/useUpload'
import { ImageCropDialog } from '@/components/ui/ImageCropDialog'

interface AvatarUploadProps {
  currentUrl?: string | null
  onUploaded: (url: string) => void
  shape?: 'circle' | 'rounded'
  size?: 'sm' | 'md'
  label?: string
  className?: string
}

export function AvatarUpload({
  currentUrl,
  onUploaded,
  shape = 'circle',
  size = 'md',
  label,
  className,
}: AvatarUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { upload, isUploading, error } = useUpload()
  const [preview, setPreview] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  // Crop step: hold the picked file + its object URL until the user confirms.
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)

  const displayUrl = preview ?? currentUrl
  const displayError = localError ?? error

  const sizeClass = size === 'sm' ? 'h-16 w-16' : 'h-20 w-20'
  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-2xl'

  // Release object URLs when they change / on unmount (no leak, no double-revoke):
  // the crop-picker URL and the cropped-preview blob URL each get one owner.
  useEffect(() => () => { if (cropSrc) URL.revokeObjectURL(cropSrc) }, [cropSrc])
  useEffect(() => () => { if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])

  const handleFile = useCallback((file: File) => {
    const err = validateImageFile(file)
    if (err) {
      setLocalError(err)
      return
    }
    setLocalError(null)
    setPendingFile(file)
    setCropSrc(URL.createObjectURL(file))
  }, [])

  const closeCrop = useCallback(() => {
    setCropSrc((prev) => { if (prev) URL.revokeObjectURL(prev); return null })
    setPendingFile(null)
  }, [])

  const handleCropConfirm = useCallback(async (area: Area) => {
    if (!cropSrc || !pendingFile) return
    // Stage 1 — crop/encode on the canvas (local, no network).
    let blob: Blob
    try {
      blob = await getCroppedBlob(cropSrc, area, pendingFile.type)
    } catch {
      setPreview(null)
      closeCrop()
      setLocalError('Не удалось обработать изображение')
      return
    }
    // Build the File from blob.type — a toBlob encoder fallback can change the format,
    // and the Content-Type sent to S3 must match the actual bytes (backend magic-byte check).
    // Keep the filename extension consistent with the actual format too.
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg'
    const name = `${pendingFile.name.replace(/\.[^./\\]+$/, '')}.${ext}`
    const cropped = new File([blob], name, { type: blob.type })
    // Re-validate (a re-encode could push a near-limit PNG over 5 MB).
    const err = validateImageFile(cropped)
    if (err) { setLocalError(err); closeCrop(); return }
    setPreview(URL.createObjectURL(blob))
    closeCrop()
    // Stage 2 — presigned upload (network); a distinct message so the failing stage is clear.
    try {
      const { publicUrl } = await upload(cropped)
      onUploaded(publicUrl)
    } catch {
      setPreview(null)
      setLocalError('Не удалось загрузить фото')
    }
  }, [cropSrc, pendingFile, upload, onUploaded, closeCrop])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <p className="text-[13px] font-medium text-foreground">{label}</p>}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className={cn(
            'group relative flex shrink-0 items-center justify-center overflow-hidden border-2 border-dashed transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            sizeClass,
            shapeClass,
            displayUrl ? 'border-transparent' : 'border-border hover:border-primary/50 hover:bg-muted/40',
            isUploading && 'pointer-events-none opacity-70',
          )}
        >
          {displayUrl ? (
            <>
              {/* F18 — `loading="lazy"` defers off-viewport decode;
                  `decoding="async"` keeps the main thread off the decode
                  path. The image size is bounded by `sizeClass` square +
                  `object-cover`, so a 10 MB JPEG preview still renders
                  within the avatar slot. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={displayUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <div className={cn(
                'absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/30 group-focus-visible:bg-black/30',
                isUploading && 'bg-black/40',
              )}>
                {isUploading ? (
                  <Loader2 size={20} className="animate-spin text-white" />
                ) : (
                  <Camera size={18} className="text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                )}
              </div>
            </>
          ) : isUploading ? (
            <Loader2 size={20} className="animate-spin text-muted-foreground" />
          ) : (
            <Camera size={20} className="text-muted-foreground" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
            className="text-[13px] font-medium text-primary hover:text-primary/80 transition-colors disabled:opacity-50"
          >
            {displayUrl ? 'Заменить фото' : 'Загрузить фото'}
          </button>
          <p className="text-[11px] text-muted-foreground mt-0.5">JPEG, PNG, WebP · до 20 МБ</p>
        </div>
      </div>

      {displayError && <p className="text-[11px] text-destructive">{displayError}</p>}

      <input ref={inputRef} type="file" accept="image/*" aria-label="Загрузить фото профиля" className="hidden" onChange={handleChange} />

      <ImageCropDialog
        src={cropSrc}
        aspect={1}
        round={shape === 'circle'}
        isBusy={isUploading}
        onConfirm={handleCropConfirm}
        onCancel={closeCrop}
      />
    </div>
  )
}
