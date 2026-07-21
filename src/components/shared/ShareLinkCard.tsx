'use client'

import { useCallback } from 'react'
import { Copy, Share2, Send, MessageCircle } from 'lucide-react'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'

/**
 * The one share surface: native share sheet with a clipboard fallback, plus one-tap
 * Telegram and WhatsApp. Extracted from `ShareProfileCard` when the referral programme
 * needed the same affordance — a fourth hand-rolled copy of `navigator.share` +
 * `t.me/share` + `wa.me` is how those three drift apart.
 *
 * Callers own the copy and the URL; this owns the mechanics and the analytics shape
 * (`share_tapped` with `source` + `method`, plus whatever `trackMeta` the caller adds).
 */
export function ShareLinkCard({
  url,
  shareText,
  title,
  subtitle,
  source,
  trackMeta,
  footer,
  testId,
}: {
  /** The URL that is copied AND shared — keep it identical so a manual copy is attributed too. */
  url: string
  /** Message body prepended to the link on Telegram / WhatsApp / the native sheet. */
  shareText: string
  title: string
  subtitle: string
  /** Analytics tag for where the share came from. */
  source: string
  /** Extra analytics fields merged into every `share_tapped` event. */
  trackMeta?: Record<string, unknown>
  /** Optional slot under the buttons — e.g. the referral page's honesty note. */
  footer?: React.ReactNode
  testId?: string
}) {
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Ссылка скопирована')
      track('share_tapped', { source, method: 'copy', ...trackMeta })
    } catch {
      toast.error('Не удалось скопировать')
    }
  }, [url, source, trackMeta])

  const nativeShare = useCallback(async () => {
    if (!navigator.share) return copy()
    try {
      await navigator.share({ title, text: shareText, url })
      track('share_tapped', { source, method: 'native', ...trackMeta })
    } catch (err) {
      // AbortError = the user dismissed the share sheet (expected). Surface anything else.
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error('Не удалось поделиться')
      }
    }
  }, [url, title, shareText, source, trackMeta, copy])

  const tg = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(shareText)}`
  const wa = `https://wa.me/?text=${encodeURIComponent(`${shareText} ${url}`)}`

  return (
    <div data-testid={testId} className="rounded-2xl border border-border-rest bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
        </div>
        {/* Always rendered (no SSR/client divergence). Uses the native share sheet when
            available, otherwise nativeShare() falls back to copying the link. */}
        <button type="button" onClick={nativeShare} aria-label="Поделиться"
          className="shrink-0 rounded-xl border border-border-rest p-2 text-foreground transition-colors hover:bg-surface-tinted">
          <Share2 size={16} />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2 overflow-hidden">
        {/* Show the SAME url that's copied/shared so a manual copy stays attributed. */}
        <code className="flex-1 truncate rounded-xl bg-surface-tinted px-3 py-2 text-xs text-foreground/80">
          {url.replace(/^https?:\/\//, '')}
        </code>
        <button type="button" onClick={copy} aria-label="Скопировать ссылку"
          className="shrink-0 rounded-xl border border-border-rest p-2 text-foreground transition-colors hover:bg-surface-tinted">
          <Copy size={16} />
        </button>
      </div>

      <div className="mt-2 flex gap-2">
        <a href={tg} target="_blank" rel="noopener noreferrer"
          onClick={() => track('share_tapped', { source, method: 'telegram', ...trackMeta })}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-rest py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-tinted">
          <Send size={14} /> Telegram
        </a>
        <a href={wa} target="_blank" rel="noopener noreferrer"
          onClick={() => track('share_tapped', { source, method: 'whatsapp', ...trackMeta })}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-rest py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-tinted">
          <MessageCircle size={14} /> WhatsApp
        </a>
      </div>

      {footer}
    </div>
  )
}
