import { useQuery, useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'

export function useEarnings(from: string, to: string) {
  return useQuery({
    queryKey: ['master', 'earnings', from, to],
    // F118: explicit `?? null` so a missing payload returns a defined value
    // instead of `undefined`. React Query treats `undefined` as "no data
    // yet", so a 204 / null response would otherwise leave the query in
    // pending forever. Callers branch on `data == null` cleanly.
    queryFn: () => mastersApi.getEarnings(from, to).then((r) => r.data.data ?? null),
  })
}

export function useEarningsDaily(from: string, to: string) {
  return useQuery({
    queryKey: ['master', 'earnings', 'daily', from, to],
    queryFn: () => mastersApi.getEarningsDaily(from, to).then((r) => r.data.data ?? null),
  })
}

export function useExportEarnings() {
  return useMutation({
    mutationFn: async ({ from, to }: { from: string; to: string }) => {
      const res = await mastersApi.exportEarningsCsv(from, to)
      const blob = res.data as Blob
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `earnings_${from}_${to}.csv`
      a.click()
      URL.revokeObjectURL(url)
    },
    onSuccess: () => {
      toast.success('Экспорт готов')
    },
    onError: (error: unknown) => {
      // F124: prefer axios.isAxiosError narrow over `as` casts. Matches the
      // pattern used in useBookings/useTips and avoids unsafe shape assumptions
      // when the error is, e.g., a thrown Error from a non-axios path.
      if (!axios.isAxiosError(error)) {
        toast.error('Не удалось экспортировать данные')
        return
      }
      if (error.response?.status === 409) {
        const data = error.response.data as { details?: { nextAvailableAt?: string } } | undefined
        const nextAt = data?.details?.nextAvailableAt
        const timeStr = nextAt ? new Date(nextAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''
        toast.error(`Экспорт доступен раз в час.${timeStr ? ` Следующий: ${timeStr}` : ''}`)
      } else {
        toast.error('Не удалось экспортировать данные')
      }
    },
  })
}
