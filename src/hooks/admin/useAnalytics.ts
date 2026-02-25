'use client'

import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '@/lib/admin-api'

export function useAnalyticsOverview(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'overview', from, to],
    queryFn: async () => (await analyticsApi.overview(from, to)).data.data!,
  })
}

export function useAnalyticsUsers(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'users', from, to],
    queryFn: async () => (await analyticsApi.users(from, to)).data.data!,
  })
}

export function useAnalyticsBookings(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'bookings', from, to],
    queryFn: async () => (await analyticsApi.bookings(from, to)).data.data!,
  })
}

export function useAnalyticsMasters(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'masters', from, to],
    queryFn: async () => (await analyticsApi.masters(from, to)).data.data!,
  })
}

export function useAnalyticsFunnel(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'funnel', from, to],
    queryFn: async () => (await analyticsApi.funnel(from, to)).data.data!,
  })
}

export function useAnalyticsServices(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'services', from, to],
    queryFn: async () => (await analyticsApi.services(from, to)).data.data!,
  })
}

export function useAnalyticsRealtime() {
  return useQuery({
    queryKey: ['analytics', 'realtime'],
    queryFn: async () => (await analyticsApi.realtime()).data.data!,
    refetchInterval: 30_000,
  })
}
