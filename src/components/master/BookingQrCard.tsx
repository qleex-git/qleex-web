'use client'

import { useCallback } from 'react'
import Image from 'next/image'
import { Download, Printer } from 'lucide-react'
import { toClient } from '@/lib/urls'
import { track } from '@/lib/analytics'

/**
 * Booking QR — a printable asset for a salon stand or business card. The QR encodes the public
 * booking link (`qleex.com/m/{slug}`). Two exports: a raw PNG download, and a print-to-PDF that
 * opens a formatted card in the browser's print dialog (every browser offers "Save as PDF" there,
 * so we get PDF export with zero dependencies — and it doubles as a real printout).
 */
// Minimal HTML-attribute/text escape — defence-in-depth before splicing any value into the
// print window's document.write() string. Inputs are a UUID + an own-origin URL (not attacker-
// controlled today), but encoding makes a future bad slug/host inert rather than breaking out.
const escHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function BookingQrCard({ masterId, slug }: { masterId: string; slug?: string | null }) {
  const qrSrc = `/api/masters/${encodeURIComponent(masterId)}/qr`
  const qrAbsolute = `${process.env.NEXT_PUBLIC_API_URL}/api/v1/public/masters/${encodeURIComponent(masterId)}/qr`
  const bookingUrl = slug ? toClient(`/m/${encodeURIComponent(slug)}`) : null

  const print = useCallback(() => {
    const w = window.open('', '_blank', 'width=480,height=640')
    if (!w) return
    track('share_tapped', { source: 'promote', method: 'qr_print', slug })
    const linkLine = bookingUrl
      ? `<p style="margin:16px 0 0;font-size:15px;color:#111;word-break:break-all">${escHtml(bookingUrl)}</p>`
      : ''
    // Trigger print from the window's own load event (after parse), then wait for the QR image —
    // calling window.print() mid-parse (before document.close) is silently dropped by some browsers.
    w.document.write(
      `<!doctype html><html><head><meta charset="utf-8"><title>QR Qleex</title>` +
        `<style>@page{margin:24mm}body{font-family:system-ui,-apple-system,sans-serif;text-align:center;color:#111}` +
        `img{width:280px;height:280px}h1{font-size:22px;margin:0 0 4px}p{margin:0}` +
        `.hint{margin-top:8px;font-size:14px;color:#666}</style></head><body>` +
        `<h1>Запись онлайн</h1><p class="hint">Наведите камеру — запишитесь за 30 секунд</p>` +
        `<div style="margin-top:24px"><img src="${escHtml(qrAbsolute)}" alt="QR"/></div>` +
        linkLine +
        `<script>window.addEventListener('load',function(){var i=document.images[0];` +
        `function go(){setTimeout(function(){window.focus();window.print()},0)}` +
        `if(i&&!i.complete){i.addEventListener('load',go);i.addEventListener('error',go)}else{go()}})</script>` +
        `</body></html>`,
    )
    w.document.close()
  }, [qrAbsolute, bookingUrl, slug])

  return (
    <div className="rounded-2xl border border-border-rest bg-white p-4">
      <div className="flex items-center gap-5">
        <Image
          src={qrSrc}
          alt="QR-код для записи"
          width={104}
          height={104}
          unoptimized
          className="h-[104px] w-[104px] rounded-xl border border-border-rest bg-white"
        />
        <div className="space-y-1.5">
          <p className="text-[14px] font-semibold text-foreground">QR-код для записи</p>
          <p className="text-[12px] text-muted-foreground">Распечатайте для визитки или стойки в салоне</p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={qrAbsolute}
              download="qleex-qr.png"
              onClick={() => track('share_tapped', { source: 'promote', method: 'qr', slug })}
              className="inline-flex items-center gap-2 rounded-xl border border-border-rest px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
            >
              <Download size={15} /> Скачать PNG
            </a>
            <button
              type="button"
              onClick={print}
              className="inline-flex items-center gap-2 rounded-xl border border-border-rest px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-tinted"
            >
              <Printer size={15} /> Печать / PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
