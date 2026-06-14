'use client'

import { useCallback, useRef, useState } from 'react'
import { ImageDown, QrCode } from 'lucide-react'
import type { MasterProfile } from '@/types/api'
import { toClient } from '@/lib/urls'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'
import { buildStyledQrSvg, svgToPngBlob } from '@/lib/qr/styledQr'
import { StyledQr } from './StyledQr'
import { storyDisplay, storyBody, storyBrand, primaryFamily } from '@/lib/story-fonts'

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

      // Fonts must be loaded before any fillText, otherwise the canvas silently
      // falls back to a system font. Resolve the next/font families + the exact
      // weights we draw. Degrade gracefully if loading fails.
      const famDisplay = primaryFamily(storyDisplay.style.fontFamily)
      const famBody = primaryFamily(storyBody.style.fontFamily)
      const famBrand = primaryFamily(storyBrand.style.fontFamily)
      await Promise.all([
        document.fonts.load(`800 122px "${famDisplay}"`),
        document.fonts.load(`700 28px "${famBody}"`),
        document.fonts.load(`600 40px "${famBody}"`),
        document.fonts.load(`700 90px "${famBrand}"`),
      ]).catch(() => { /* fall back to system font */ })

      // letterSpacing on Canvas2D is recent — set via a guarded cast so older
      // engines (and the TS DOM lib if it lags) don't break the render.
      const setTracking = (v: string) => {
        try { (ctx as unknown as { letterSpacing: string }).letterSpacing = v } catch { /* unsupported */ }
      }

      // ctx.roundRect is Chrome 99 / Safari 15.4+; many masters share from
      // older mobile Safari. Build the path manually when it's missing so the
      // whole story doesn't fail (the outer catch would just toast an error).
      const roundRectPath = (x: number, y: number, w: number, h: number, r: number) => {
        ctx.beginPath()
        const rr = ctx as unknown as { roundRect?: (x: number, y: number, w: number, h: number, r: number) => void }
        if (typeof rr.roundRect === 'function') { rr.roundRect(x, y, w, h, r); return }
        ctx.moveTo(x + r, y)
        ctx.arcTo(x + w, y, x + w, y + h, r)
        ctx.arcTo(x + w, y + h, x, y + h, r)
        ctx.arcTo(x, y + h, x, y, r)
        ctx.arcTo(x, y, x + w, y, r)
        ctx.closePath()
      }

      // ── Background: «Космос-туманность» (b4) — near-black base + purple
      //    nebula radials + violet/gold glow overlay (ports the gallery CSS). ──
      ctx.fillStyle = '#0a0612'
      ctx.fillRect(0, 0, W, H)
      const nebula = (cx: number, cy: number, r: number, color: string) => {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
        g.addColorStop(0, color)
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, H)
      }
      nebula(W * 0.28, H * 0.14, W * 1.05, '#3a1466')
      nebula(W * 0.82, H * 0.86, W * 1.05, '#5b1f7a')
      nebula(W * 0.5, H * 0.22, W * 0.78, 'rgba(139,92,246,0.55)')
      nebula(W * 0.8, H * 0.9, W * 0.62, 'rgba(212,175,55,0.30)')

      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'

      // ── Brand «Qleex» — Lora, violet→gold gradient, soft glow ──
      ctx.font = `700 90px "${famBrand}", Georgia, serif`
      const brandGrad = ctx.createLinearGradient(W / 2 - 160, 0, W / 2 + 160, 0)
      brandGrad.addColorStop(0, violet)
      brandGrad.addColorStop(1, gold)
      ctx.save()
      ctx.shadowColor = 'rgba(139,92,246,0.7)'
      ctx.shadowBlur = 40
      ctx.fillStyle = brandGrad
      ctx.fillText('Qleex', W / 2, 232)
      ctx.restore()

      // ── Kicker «ЗАПИШИТЕСЬ ОНЛАЙН» — Manrope 700, wide tracking ──
      ctx.save()
      ctx.font = `700 28px "${famBody}", system-ui, sans-serif`
      ctx.fillStyle = '#c4b5fd'
      setTracking('11px')
      ctx.fillText('ЗАПИШИТЕСЬ ОНЛАЙН', W / 2, 332)
      setTracking('0px')
      ctx.restore()

      // ── Name — Unbounded 800, glow, auto-shrink to fit width ──
      const nameLines = wrap(profile.displayName, 13)
      const avail = W - 200
      let nameSize = 122
      ctx.font = `800 ${nameSize}px "${famDisplay}", system-ui, sans-serif`
      const widest = nameLines.length ? Math.max(...nameLines.map((l) => ctx.measureText(l).width)) : 0
      if (widest > avail) nameSize = Math.max(64, Math.floor(nameSize * (avail / widest)))
      const lineH = nameSize * 1.02
      ctx.font = `800 ${nameSize}px "${famDisplay}", system-ui, sans-serif`
      ctx.fillStyle = '#FFFFFF'
      ctx.save()
      ctx.shadowColor = 'rgba(139,92,246,0.6)'
      ctx.shadowBlur = 40
      const nameTop = 470
      // maxWidth hard-clamps a single ultra-long word that wrap() can't split.
      nameLines.forEach((ln, i) => ctx.fillText(ln, W / 2, nameTop + i * lineH, avail))
      ctx.restore()

      // ── Rating — Manrope 600, the score in gold ──
      if (profile.averageRating != null && profile.reviewCount > 0) {
        const ratingY = nameTop + (nameLines.length - 1) * lineH + 96
        ctx.font = `600 40px "${famBody}", system-ui, sans-serif`
        const star = '★ '
        const num = profile.averageRating.toFixed(1)
        const tail = `  ·  ${profile.reviewCount} отзывов`
        ctx.textAlign = 'left'
        const wStar = ctx.measureText(star).width
        const wNum = ctx.measureText(num).width
        const wTail = ctx.measureText(tail).width
        let x = W / 2 - (wStar + wNum + wTail) / 2
        ctx.fillStyle = '#d8ccff'; ctx.fillText(star, x, ratingY); x += wStar
        ctx.fillStyle = gold; ctx.fillText(num, x, ratingY); x += wNum
        ctx.fillStyle = '#d8ccff'; ctx.fillText(tail, x, ratingY)
        ctx.textAlign = 'center'
      }

      // ── QR — custom styled QR inside a white rounded plate with violet glow ──
      const qrBox = 560
      const qrX = (W - qrBox) / 2
      const qrY = 1146
      ctx.save()
      ctx.shadowColor = 'rgba(139,92,246,0.5)'
      ctx.shadowBlur = 60
      ctx.fillStyle = '#FFFFFF'
      roundRectPath(qrX, qrY, qrBox, qrBox, 34)
      ctx.fill()
      ctx.restore()
      await new Promise<void>((resolve) => {
        const qr = new Image()
        qr.onload = () => {
          ctx.save()
          roundRectPath(qrX, qrY, qrBox, qrBox, 34)
          ctx.clip()
          ctx.drawImage(qr, qrX, qrY, qrBox, qrBox)
          ctx.restore()
          resolve()
        }
        qr.onerror = () => resolve()
        qr.src = 'data:image/svg+xml,' + encodeURIComponent(buildStyledQrSvg(qrData, { size: qrBox, quiet: 3 }))
      })

      // ── URL ──
      if (bookingUrl) {
        ctx.font = `600 40px "${famBody}", system-ui, sans-serif`
        ctx.fillStyle = '#efe9ff'
        setTracking('2px')
        ctx.fillText(bookingUrl.replace(/^https?:\/\//, ''), W / 2, qrY + qrBox + 84)
        setTracking('0px')
      }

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
    // Story-font .variable classes only register the @font-face (no visible
    // font change here) so makeStory's canvas can load them via document.fonts.
    <div className={`${storyDisplay.variable} ${storyBody.variable} ${storyBrand.variable} rounded-2xl border border-border-rest bg-white p-4`}>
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
