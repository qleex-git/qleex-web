'use client'

import { toClient } from '@/lib/urls'
import { ShareLinkCard } from '@/components/shared/ShareLinkCard'

const SHARE_TEXT = 'Запишитесь ко мне онлайн на Qleex 💅'

/**
 * "Поделиться профилем" — the master's #1 self-marketing tool: the public booking link
 * `qleex.com/m/{slug}`. Copy + native share + one-tap Telegram/WhatsApp, all owned by the
 * shared `<ShareLinkCard>`; this component only decides WHAT is shared. `source` tags the
 * analytics so we can see where shares come from. Renders nothing until the master has a
 * slug (vanity URL).
 */
export function ShareProfileCard({ slug, source }: { slug?: string | null; source: string }) {
  const url = slug ? toClient(`/m/${encodeURIComponent(slug)}`) : null
  // The shared URL carries ?source=shared so a booking made from it is attributed to the master's
  // own link (BookingSource.SHARED) — that's how "N записей с вашей ссылки" is measured. The
  // displayed link stays clean.
  const shareUrl = url ? `${url}?source=shared` : null

  if (!url || !shareUrl) return null

  return (
    <ShareLinkCard
      url={shareUrl}
      shareText={SHARE_TEXT}
      title="Поделитесь профилем"
      subtitle="Отправьте ссылку клиентам — записи приходят прямо из неё"
      source={source}
      trackMeta={{ slug }}
    />
  )
}
