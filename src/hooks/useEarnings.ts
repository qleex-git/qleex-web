import { useQuery, useMutation } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'

export function useEarnings(from: string, to: string) {
  return useQuery({
    queryKey: ['master', 'earnings', from, to],
    queryFn: () => mastersApi.getEarnings(from, to).then((r) => r.data.data),
  })
}

export function useEarningsDaily(from: string, to: string) {
  return useQuery({
    queryKey: ['master', 'earnings', 'daily', from, to],
    queryFn: () => mastersApi.getEarningsDaily(from, to).then((r) => r.data.data),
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
      const status = (error as { response?: { status?: number } })?.response?.status
      if (status === 409) {
        const data = (error as { response?: { data?: { details?: { nextAvailableAt?: string } } } })?.response?.data
        const nextAt = data?.details?.nextAvailableAt
        const timeStr = nextAt ? new Date(nextAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : ''
        toast.error(`Экспорт доступен раз в час.${timeStr ? ` Следующий: ${timeStr}` : ''}`)
      } else {
        toast.error('Не удалось экспортировать данные')
      }
    },
  })
}
