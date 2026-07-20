'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/lib/admin-api'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/lib/permissions'

function ageDays(iso: string | null | undefined): number | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return Math.floor((Date.now() - d.getTime()) / 86_400_000)
}

/** Compact moderation-backlog summary (portfolio + reviews) for the moderation surfaces. */
export function ModerationQueueBanner() {
  const role = useAuthStore((s) => s.user?.role ?? '')
  const allowed = hasPermission(role, 'VIEW_USERS')
  const { data } = useQuery({
    queryKey: ['admin', 'moderation-queue'],
    queryFn: () => adminApi.moderationQueue().then((r) => r.data.data),
    staleTime: 60_000,
    enabled: allowed,
  })

  if (!data) return null

  const portfolioAge = ageDays(data.portfolioOldestPendingAt)
  const reviewsAge = ageDays(data.reviewsOldestPendingAt)
  const nothing = data.portfolioPending === 0 && data.reviewsPending === 0 && data.abuseReportsOpen === 0
  if (nothing) return null

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm dark:border-amber-800 dark:bg-amber-950">
      <span className="font-medium text-amber-800 dark:text-amber-200">Очередь модерации</span>
      <span className="text-amber-700 dark:text-amber-300">
        Фото на проверке: <b>{data.portfolioPending}</b>
        {portfolioAge != null && portfolioAge > 0 && <span className="text-amber-700 dark:text-amber-400"> · старейшее {portfolioAge} дн.</span>}
      </span>
      <span className="text-amber-700 dark:text-amber-300">
        Отзывы на проверке: <b>{data.reviewsPending}</b>
        {reviewsAge != null && reviewsAge > 0 && <span className="text-amber-700 dark:text-amber-400"> · старейшее {reviewsAge} дн.</span>}
      </span>
      {data.abuseReportsOpen > 0 && (
        <Link href="/admin/abuse-reports" className="font-medium text-red-600 hover:underline dark:text-red-400">
          Жалобы: {data.abuseReportsOpen}
        </Link>
      )}
      {data.portfolioRejected > 0 && (
        <span className="text-amber-700 dark:text-amber-400">Отклонено фото: {data.portfolioRejected}</span>
      )}
    </div>
  )
}
