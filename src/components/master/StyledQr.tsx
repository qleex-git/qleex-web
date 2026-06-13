'use client'

import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import { buildStyledQrSvg } from '@/lib/qr/styledQr'

/**
 * Inline branded QR (the locked Qleex design — see lib/qr/styledQr). Renders the generated SVG;
 * `data` is the URL encoded into the code. The URL lives only in the QR matrix, not in markup.
 */
export function StyledQr({
  data,
  size = 520,
  quiet = 4,
  idSuffix = 'qr',
  className,
}: {
  data: string
  size?: number
  quiet?: number
  idSuffix?: string
  className?: string
}) {
  // qrcode-generator throws (a string) if data overflows capacity. Slug URLs never do, but guard
  // the render path anyway — a thrown value here would crash the tree (no error boundary above).
  const svg = useMemo(() => {
    try {
      return buildStyledQrSvg(data, { size, quiet, idSuffix })
    } catch {
      return ''
    }
  }, [data, size, quiet, idSuffix])
  // The SVG carries explicit px dimensions (for PNG raster); scale it to the container inline.
  return (
    <div
      className={cn('[&>svg]:block [&>svg]:h-full [&>svg]:w-full', className)}
      role="img"
      aria-label="QR-код для записи"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
