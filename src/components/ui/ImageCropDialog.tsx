'use client'

import { useCallback, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface ImageCropDialogProps {
  /** Object URL of the picked image. `null` = closed. */
  src: string | null
  /** Crop aspect ratio (width/height). Default 1 (square). */
  aspect?: number
  /** Round crop overlay (for circular avatars). */
  round?: boolean
  /** Called with the pixel crop rect when the user confirms. */
  onConfirm: (area: Area) => void
  onCancel: () => void
  isBusy?: boolean
}

export function ImageCropDialog({
  src, aspect = 1, round = false, onConfirm, onCancel, isBusy = false,
}: ImageCropDialogProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [areaPixels, setAreaPixels] = useState<Area | null>(null)

  const onCropComplete = useCallback((_: Area, areaPx: Area) => {
    setAreaPixels(areaPx)
  }, [])

  return (
    <Dialog open={src !== null} onOpenChange={(v) => { if (!v) onCancel() }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Кадрирование фото</DialogTitle>
        </DialogHeader>

        <div className="relative h-64 w-full overflow-hidden rounded-xl bg-black/80">
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              cropShape={round ? 'round' : 'rect'}
              showGrid={false}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          )}
        </div>

        <label htmlFor="crop-zoom" className="block text-sm text-text-muted">
          Масштаб
          <input
            id="crop-zoom"
            aria-label="Масштаб"
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="mt-1 w-full"
          />
        </label>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={isBusy}>Отмена</Button>
          <Button
            disabled={!areaPixels || isBusy}
            onClick={() => { if (areaPixels) onConfirm(areaPixels) }}
          >
            Применить
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
