'use client'

import { useCallback, useRef, useState } from 'react'
import { ImageDown, QrCode } from 'lucide-react'
import type { MasterProfile } from '@/types/api'
import { toClient } from '@/lib/urls'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import { buildStyledQrSvg, svgToPngBlob } from '@/lib/qr/styledQr'
import { StyledQr } from './StyledQr'

const BRAND_VIOLET = '#7C3AED'
const BRAND_GOLD = '#D4AF37'

function brandColor(varName: string, fallback: string): string {
  if (typeof window === 'undefined') return fallback
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim()
  return v || fallback
}

function triggerDownload(href: string, filename: string) {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoke after a tick — iOS Safari may not have started the download synchronously.
  setTimeout(() => URL.revokeObjectURL(href), 200)
}

/** Wrap a string to <= maxChars-per-line. */
function wrap(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars && line) {
      lines.push(line.trim())
      line = w
    } else {
      line = (line + ' ' + w).trim()
    }
  }
  if (line) lines.push(line)
  return lines.slice(0, 3)
}

/**
 * Unified visual-assets card for the Продвижение hub — the branded QR + a one-tap story image,
 * the two share materials that beat a plain link. Compact: the QR doubles as the preview and as a
 * downloadable PNG (for a salon stand / business card); the story is a ready 1080×1920 social image.
 * Both encode the booking link with `?source=shared` so scans/visits are attributed to the master.
 */
export function ShareAssetsCard({ profile }: { profile: MasterProfile }) {
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const bookingUrl = profile.slug ? toClient(`/m/${encodeURIComponent(profile.slug)}`) : null
  const qrData = bookingUrl ? `${bookingUrl}?source=shared` : null

  const makeStory = useCallback(async () => {
    if (busyRef.current || !qrData) return
    busyRef.current = true
    setBusy(true)
    try {
      const W = 1080
      const H = 1920
      const canvas = document.createElement('canvas')
      canvas.width = W
      canvas.height = H
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('no 2d context')

      const violet = brandColor('--raw-violet', BRAND_VIOLET)
      const gold = brandColor('--raw-gold', BRAND_GOLD)

      const grad = ctx.createLinearGradient(0, 0, W, H)
      grad.addColorStop(0, violet)
      grad.addColorStop(1, '#4C1D95')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, W, H)

      ctx.textAlign = 'center'
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '600 56px system-ui, -apple-system, sans-serif'
      ctx.fillText('Запишитесь онлайн', W / 2, 260)

      ctx.font = '800 84px system-ui, -apple-system, sans-serif'
      wrap(profile.displayName, 16).forEach((ln, i) => ctx.fillText(ln, W / 2, 400 + i * 96))

      if (profile.averageRating != null && profile.reviewCount > 0) {
        ctx.fillStyle = gold
        ctx.font = '600 52px system-ui, -apple-system, sans-serif'
        ctx.fillText(`★ ${profile.averageRating.toFixed(1)}  ·  ${profile.reviewCount} отзывов`, W / 2, 690)
      }

      // Branded QR — rasterise the styled SVG (self-contained, no taint).
      await new Promise<void>((resolve) => {
        const qr = new Image()
        qr.onload = () => {
          const box = 540
          ctx.drawImage(qr, (W - box) / 2, 820, box, box)
          resolve()
        }
        qr.onerror = () => resolve()
        qr.src = 'data:image/svg+xml,' + encodeURIComponent(buildStyledQrSvg(qrData, { size: 540, quiet: 3 }))
      })

      ctx.fillStyle = '#FFFFFF'
      ctx.font = '500 44px system-ui, -apple-system, sans-serif'
      if (bookingUrl) ctx.fillText(bookingUrl.replace(/^https?:\/\//, ''), W / 2, 1490)

      ctx.font = '800 60px system-ui, -apple-system, sans-serif'
      ctx.fillText('Qleex', W / 2, 1740)

      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
      if (!blob) throw new Error('toBlob failed')
      const url = URL.createObjectURL(blob)
      triggerDownload(url, `qleex-story-${profile.slug ?? profile.id}.png`)
      track('share_image_generated', { source: 'promote', format: 'story', slug: profile.slug })
    } catch {
      toast.error('Не удалось создать изображение')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }, [profile.id, profile.slug, profile.displayName, profile.averageRating, profile.reviewCount, bookingUrl, qrData])

  const downloadQr = useCallback(async () => {
    if (!qrData) return
    try {
      const blob = await svgToPngBlob(buildStyledQrSvg(qrData, { size: 1024, quiet: 4 }), 1024)
      const url = URL.createObjectURL(blob)
      triggerDownload(url, `qleex-qr-${profile.slug ?? profile.id}.png`)
      track('share_tapped', { source: 'promote', method: 'qr', slug: profile.slug })
    } catch {
      toast.error('Не удалось скачать QR')
    }
  }, [qrData, profile.slug, profile.id])

  if (!qrData) return null

  return (
    <div className="rounded-2xl border border-border-rest bg-white p-4">
      <p className="text-[14px] font-semibold text-foreground">Материалы для записи</p>
      <p className="mt-0.5 text-[12px] text-muted-foreground">
        QR-код и готовая сторис — делитесь, чтобы клиенты записывались
      </p>

      <div className="mt-4 flex items-center gap-4">
        <StyledQr
          data={qrData}
          size={320}
          idSuffix={`assets-${profile.id.slice(0, 8)}`}
          className="h-[128px] w-[128px] shrink-0 overflow-hidden rounded-2xl border border-border-rest [&>svg]:block"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <button
            type="button"
            onClick={makeStory}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-primary/90 active:scale-[0.99] disabled:opacity-60"
          >
            <ImageDown size={16} /> {busy ? 'Создаём…' : 'Сторис для соцсетей'}
          </button>
          <button
            type="button"
            onClick={downloadQr}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border-rest px-4 py-2.5 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
          >
            <QrCode size={16} /> Скачать QR-код
          </button>
          <p className="text-[11px] text-muted-foreground">QR — для визитки или стойки в салоне</p>
        </div>
      </div>
    </div>
  )
}
