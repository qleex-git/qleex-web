import { useEffect, useRef } from 'react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { toast } from 'sonner'
import { bookingsApi } from '@/lib/api'
import type { Booking } from '@/types/api'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function useOpenBookingFromQuery(options: {
  bookings: Booking[] | undefined
  isLoading: boolean
  setSelectedBooking: (b: Booking | null) => void
  setActiveTab?: (tab: string) => void
  activeStatuses: Booking['status'][]
  // When the deep link carries `review=1` (review-request CTA), signal the page
  // to auto-open the review form on the opened booking. No-op for plain `open=`.
  setAutoOpenReview?: (v: boolean) => void
}) {
  const { bookings, isLoading, setSelectedBooking, setActiveTab, activeStatuses, setAutoOpenReview } = options
  const searchParams = useSearchParams()
  const router = useRouter()
  // usePathname instead of window.location: SSR-safe (window is undefined during
  // server render) and aligned with the App Router — no hydration mismatch risk.
  const pathname = usePathname()
  const resolvedRef = useRef(false)

  const openId = searchParams.get('open')
  const wantsReview = searchParams.get('review') === '1'

  useEffect(() => {
    if (!openId || resolvedRef.current || isLoading) return

    const clearOpenParam = () => {
      const params = new URLSearchParams(searchParams.toString())
      params.delete('open')
      params.delete('review')
      const qs = params.toString()
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    }

    if (!UUID_REGEX.test(openId)) {
      resolvedRef.current = true
      toast.error('Некорректная ссылка на запись')
      clearOpenParam()
      return
    }

    if (!bookings) return

    // Search in local list
    const found = bookings.find((b) => b.id === openId)
    if (found) {
      resolvedRef.current = true
      // Switch tab if needed
      if (setActiveTab && !activeStatuses.includes(found.status)) {
        setActiveTab('history')
      }
      setSelectedBooking(found)
      if (wantsReview) setAutoOpenReview?.(true)
      clearOpenParam()
      return
    }

    // Fallback fetch
    resolvedRef.current = true
    bookingsApi
      .getById(openId)
      .then((res) => {
        if (res.data?.data) {
          setSelectedBooking(res.data.data)
          if (wantsReview) setAutoOpenReview?.(true)
        } else {
          toast.error('Запись не найдена или недоступна')
        }
      })
      .catch(() => {
        toast.error('Запись не найдена или недоступна')
      })
      .finally(() => {
        clearOpenParam()
      })
  }, [openId, wantsReview, isLoading, bookings, setSelectedBooking, setActiveTab, setAutoOpenReview, activeStatuses, router, searchParams, pathname])
}
