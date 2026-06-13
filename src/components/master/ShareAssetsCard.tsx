'use client'

import { useCallback, useRef, useState } from 'react'
import { ImageDown, Contact } from 'lucide-react'
import type { MasterProfile } from '@/types/api'
import { toClient } from '@/lib/urls'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'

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
}

/** Wrap a string to <= maxChars-per-line, centered draw. Returns the lines. */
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
 * Visual share assets for the Продвижение hub — visuals beat plain links on social CTR.
 * - "Сторис" — a 1080×1920 branded story image (name + ★rating + booking QR + link) rendered on a
 *   canvas and downloaded as PNG. The QR is loaded from the same-origin BFF proxy, so the canvas is
 *   never tainted (toBlob stays allowed).
 * - "Сохранить контакт" — a vCard (.vcf) carrying the booking link, for a phone contact / NFC card.
 */
// vCard values must not contain CR/LF — a newline in displayName/url would inject arbitrary
// properties into the .vcf. Collapse line breaks defensively at the construction point.
const vcardSafe = (s: string) => s.replace(/[\r\n]+/g, ' ').trim()

export function ShareAssetsCard({ profile }: { profile: MasterProfile }) {
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const bookingUrl = profile.slug ? toClient(`/m/${encodeURIComponent(profile.slug)}`) : null

  const makeStory = useCallback(async () => {
    if (busyRef.current) return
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

      // QR — same-origin BFF proxy → no canvas taint.
      await new Promise<void>((resolve) => {
        const qr = new Image()
        qr.onload = () => {
          const box = 520
          const x = (W - box) / 2
          const y = 800
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(x - 28, y - 28, box + 56, box + 56)
          ctx.drawImage(qr, x, y, box, box)
          resolve()
        }
        qr.onerror = () => resolve()
        qr.src = `/api/masters/${encodeURIComponent(profile.id)}/qr`
      })

      ctx.fillStyle = '#FFFFFF'
      ctx.font = '500 44px system-ui, -apple-system, sans-serif'
      if (bookingUrl) ctx.fillText(bookingUrl.replace(/^https?:\/\//, ''), W / 2, 1480)

      ctx.font = '800 60px system-ui, -apple-system, sans-serif'
      ctx.fillText('Qleex', W / 2, 1740)

      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'))
      if (!blob) throw new Error('toBlob failed')
      const url = URL.createObjectURL(blob)
      triggerDownload(url, `qleex-story-${profile.slug ?? profile.id}.png`)
      URL.revokeObjectURL(url)
      track('share_image_generated', { source: 'promote', format: 'story', slug: profile.slug })
    } catch {
      toast.error('Не удалось создать изображение')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }, [profile.id, profile.slug, profile.displayName, profile.averageRating, profile.reviewCount, bookingUrl])

  const saveVCard = useCallback(() => {
    const vcard = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${vcardSafe(profile.displayName)}`,
      'ORG:Qleex',
      ...(bookingUrl ? [`URL:${vcardSafe(bookingUrl)}`] : []),
      'NOTE:Запись онлайн на Qleex',
      'END:VCARD',
      '',
    ].join('\r\n')
    const blob = new Blob([vcard], { type: 'text/vcard;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    triggerDownload(url, `qleex-${profile.slug ?? profile.id}.vcf`)
    URL.revokeObjectURL(url)
    track('share_tapped', { source: 'promote', method: 'vcard', slug: profile.slug })
  }, [profile.displayName, profile.slug, profile.id, bookingUrl])

  if (!bookingUrl) return null

  return (
    <div className="rounded-2xl border border-border-rest bg-white p-4">
      <p className="text-[14px] font-semibold text-foreground">Визуальные ассеты</p>
      <p className="mt-0.5 text-[12px] text-muted-foreground">
        Картинка для сторис и контакт для телефона — делиться удобнее, чем ссылкой
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={makeStory}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-[13px] font-medium text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
        >
          <ImageDown size={15} /> {busy ? 'Создаём…' : 'Сторис для соцсетей'}
        </button>
        <button
          type="button"
          onClick={saveVCard}
          className="inline-flex items-center gap-2 rounded-xl border border-border-rest px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
        >
          <Contact size={15} /> Сохранить контакт
        </button>
      </div>
    </div>
  )
}
