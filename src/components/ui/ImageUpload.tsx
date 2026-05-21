'use client'

import { useCallback, useRef, useState } from 'react'
import { Upload, X, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { validateImageFile } from '@/lib/upload-api'

interface ImageUploadProps {
  onUpload: (file: File) => void
  isUploading?: boolean
  error?: string | null
  disabled?: boolean
  className?: string
}

export function ImageUpload({ onUpload, isUploading, error, disabled, className }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)

  const handleFile = useCallback(
    (file: File) => {
      const err = validateImageFile(file)
      if (err) {
        setLocalError(err)
        return
      }
      setLocalError(null)
      // F19 — typeof-check on FileReader result. See AvatarUpload for
      // rationale; defensive guard against a failure path silently
      // pushing null into preview.
      const reader = new FileReader()
      reader.onload = (e) => {
        const result = e.target?.result
        if (typeof result === 'string') setPreview(result)
      }
      reader.readAsDataURL(file)
      onUpload(file)
    },
    [onUpload],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(false)
      if (disabled || isUploading) return
      const file = e.dataTransfer.files[0]
      if (file) handleFile(file)
    },
    [disabled, isUploading, handleFile],
  )

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  const clearPreview = () => {
    setPreview(null)
    setLocalError(null)
  }

  const displayError = localError ?? error

  return (
    <div className={cn('space-y-2', className)}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => !disabled && !isUploading && inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && !disabled && !isUploading && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={cn(
          'relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed',
          'min-h-[140px] cursor-pointer transition-colors select-none',
          dragOver && 'border-primary bg-primary/5',
          !dragOver && 'border-border hover:border-primary/50 hover:bg-muted/40',
          (disabled || isUploading) && 'pointer-events-none opacity-60',
          displayError && 'border-destructive/60',
        )}
      >
        {preview ? (
          <>
            {/* F18 — see AvatarUpload for the lazy + async rationale.
                The h-32 container + object-cover bounds the visual size
                regardless of the underlying file dimensions. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-32 w-full rounded-xl object-cover"
            />
            {isUploading && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40">
                <Loader2 size={28} className="animate-spin text-white" />
              </div>
            )}
            {!isUploading && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  clearPreview()
                }}
                className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
              >
                <X size={14} />
              </button>
            )}
          </>
        ) : isUploading ? (
          <>
            <Loader2 size={28} className="animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Загрузка...</p>
          </>
        ) : (
          <>
            <Upload size={28} className="text-muted-foreground" />
            <div className="text-center">
              <p className="text-sm font-medium">Нажмите или перетащите файл</p>
              <p className="text-xs text-muted-foreground mt-0.5">JPEG, PNG, WebP, GIF · до 5 МБ</p>
            </div>
          </>
        )}
      </div>

      {displayError && <p className="text-xs text-destructive">{displayError}</p>}

      <input ref={inputRef} type="file" accept="image/*" aria-label="Загрузить изображение" className="hidden" onChange={handleChange} />
    </div>
  )
}
