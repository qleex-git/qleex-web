import { useQuery } from '@tanstack/react-query'
import { salonsApi } from '@/lib/api'
import { useSalonStats } from './useSalonStats'

export function useSalonServiceBreakdown(from: string, to: string) {
  return useQuery({
    queryKey: ['salon', 'analytics', 'services', from, to],
    queryFn: () => salonsApi.getServiceBreakdown(from, to).then(r => r.data.data),
  })
}

export function useSalonPeakTimes(from: string, to: string) {
  return useQuery({
    queryKey: ['salon', 'analytics', 'peak-times', from, to],
    queryFn: () => salonsApi.getPeakTimes(from, to).then(r => r.data.data),
  })
}

export function useSalonClientMix(from: string, to: string) {
  return useQuery({
    queryKey: ['salon', 'analytics', 'client-mix', from, to],
    queryFn: () => salonsApi.getClientMix(from, to).then(r => r.data.data),
  })
}

export function useSalonOccupancy(from: string, to: string) {
  return useQuery({
    queryKey: ['salon', 'analytics', 'occupancy', from, to],
    queryFn: () => salonsApi.getOccupancy(from, to).then(r => r.data.data),
  })
}

export function useSalonAnalyticsPage(from: string, to: string) {
  const stats = useSalonStats(from, to)
  const services = useSalonServiceBreakdown(from, to)
  const peakTimes = useSalonPeakTimes(from, to)
  const clientMix = useSalonClientMix(from, to)
  const occupancy = useSalonOccupancy(from, to)

  const isLoading = stats.isLoading || services.isLoading || peakTimes.isLoading || clientMix.isLoading || occupancy.isLoading
  const isError = stats.isError || services.isError || peakTimes.isError || clientMix.isError || occupancy.isError

  return { stats, services, peakTimes, clientMix, occupancy, isLoading, isError }
}
