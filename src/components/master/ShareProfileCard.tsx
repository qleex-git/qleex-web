'use client'

import { useCallback } from 'react'
import { Copy, Share2, Send, MessageCircle } from 'lucide-react'
import { toClient } from '@/lib/urls'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'

const SHARE_TEXT = 'Запишитесь ко мне онлайн на Qleex 💅'

/**
 * "Поделиться профилем" — the master's #1 self-marketing tool: the public booking link
 * `qleex.com/m/{slug}`. Copy + native share + one-tap Telegram/WhatsApp. Reused on the
 * dashboard and the Продвижение hub. `source` tags the analytics so we can see where shares
 * come from. Renders nothing until the master has a slug (vanity URL).
 */
export function ShareProfileCard({ slug, source }: { slug?: string | null; source: string }) {
  const url = slug ? toClient(`/m/${encodeURIComponent(slug)}`) : null
  // The shared URL carries ?source=shared so a booking made from it is attributed to the master's
  // own link (BookingSource.SHARED) — that's how "N записей с вашей ссылки" is measured. The
  // displayed link stays clean.
  const shareUrl = url ? `${url}?source=shared` : null

  const copy = useCallback(async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success('Ссылка скопирована')
      track('share_tapped', { source, method: 'copy', slug })
    } catch {
      toast.error('Не удалось скопировать')
    }
  }, [shareUrl, source, slug])

  const nativeShare = useCallback(async () => {
    if (!shareUrl || !navigator.share) return copy()
    try {
      await navigator.share({ title: 'Запись онлайн', text: SHARE_TEXT, url: shareUrl })
      track('share_tapped', { source, method: 'native', slug })
    } catch (err) {
      // AbortError = the user dismissed the share sheet (expected). Surface anything else.
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error('Не удалось поделиться')
      }
    }
  }, [shareUrl, source, slug, copy])

  if (!url || !shareUrl) return null

  const tg = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(SHARE_TEXT)}`
  const wa = `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${shareUrl}`)}`

  return (
    <div className="rounded-2xl border border-border-rest bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-foreground">Поделитесь профилем</p>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            Отправьте ссылку клиентам — записи приходят прямо из неё
          </p>
        </div>
        {/* Always rendered (no SSR/client divergence). Uses the native share sheet when available,
            otherwise nativeShare() falls back to copying the link. */}
        <button type="button" onClick={nativeShare} aria-label="Поделиться"
          className="shrink-0 rounded-xl border border-border-rest p-2 text-foreground transition-colors hover:bg-surface-tinted">
          <Share2 size={16} />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2 overflow-hidden">
        {/* Show the SAME url that's copied/shared (with ?source=shared) so a master who copies the
            visible text manually still gets their bookings attributed. */}
        <code className="flex-1 truncate rounded-xl bg-surface-tinted px-3 py-2 text-[12px] text-foreground/80">
          {shareUrl.replace(/^https?:\/\//, '')}
        </code>
        <button type="button" onClick={copy} aria-label="Скопировать ссылку"
          className="shrink-0 rounded-xl border border-border-rest p-2 text-foreground transition-colors hover:bg-surface-tinted">
          <Copy size={16} />
        </button>
      </div>

      <div className="mt-2 flex gap-2">
        <a href={tg} target="_blank" rel="noopener noreferrer"
          onClick={() => track('share_tapped', { source, method: 'telegram', slug })}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-rest py-2 text-[12px] font-medium text-foreground transition-colors hover:bg-surface-tinted">
          <Send size={14} /> Telegram
        </a>
        <a href={wa} target="_blank" rel="noopener noreferrer"
          onClick={() => track('share_tapped', { source, method: 'whatsapp', slug })}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-rest py-2 text-[12px] font-medium text-foreground transition-colors hover:bg-surface-tinted">
          <MessageCircle size={14} /> WhatsApp
        </a>
      </div>
    </div>
  )
}
