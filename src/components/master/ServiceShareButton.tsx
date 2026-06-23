'use client'

import { useCallback } from 'react'
import { Share2 } from 'lucide-react'
import { toClient } from '@/lib/urls'
import { track } from '@/lib/analytics'
import { toast } from 'sonner'

/**
 * T2.3 — per-service share. A master shares a single service ("записывайтесь на Маникюр") as a deep
 * link `qleex.com/m/{slug}?source=shared&serviceId={id}`. Opening it pre-selects that service in the
 * booking sheet (see the /m/[slug] `initialServiceId` wiring) AND attributes any resulting booking to
 * BookingSource.SHARED — the same "N записей с вашей ссылки" metric as the profile-level share. Native
 * share sheet when available, otherwise copies the link. Renders nothing until the master has a vanity
 * slug (the public URL is slug-based, mirroring ShareProfileCard).
 */
export function ServiceShareButton({
  slug,
  serviceId,
  serviceTitle,
}: {
  slug?: string | null
  serviceId: string
  serviceTitle: string
}) {
  const shareUrl = slug
    ? `${toClient(`/m/${encodeURIComponent(slug)}`)}?source=shared&serviceId=${encodeURIComponent(serviceId)}`
    : null

  const copy = useCallback(async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      toast.success('Ссылка на услугу скопирована')
      track('service_share_tapped', { method: 'copy', slug, serviceId })
    } catch {
      toast.error('Не удалось скопировать')
    }
  }, [shareUrl, slug, serviceId])

  const share = useCallback(async () => {
    if (!shareUrl) return
    if (!navigator.share) return copy()
    try {
      await navigator.share({
        title: 'Запись онлайн',
        text: `Запишитесь ко мне на «${serviceTitle}» на Qleex 💅`,
        url: shareUrl,
      })
      track('service_share_tapped', { method: 'native', slug, serviceId })
    } catch (err) {
      // AbortError = the master dismissed the share sheet (expected). Surface anything else.
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error('Не удалось поделиться')
      }
    }
  }, [shareUrl, serviceTitle, slug, serviceId, copy])

  if (!shareUrl) return null

  return (
    <button
      type="button"
      onClick={share}
      aria-label={`Поделиться услугой «${serviceTitle}»`}
      className="flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-tinted hover:text-foreground"
    >
      <Share2 size={16} />
    </button>
  )
}
