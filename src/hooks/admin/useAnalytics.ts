'use client'

import { useQuery } from '@tanstack/react-query'
import { analyticsApi, supportAnalyticsApi } from '@/lib/admin-api'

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

export function useAdminMasterDetail(id: string, from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'master-detail', id, from, to],
    queryFn: async () => (await analyticsApi.masterDetail(id, from, to)).data.data!,
    enabled: !!id,
  })
}

export function useAdminClientDetail(id: string, from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'client-detail', id, from, to],
    queryFn: async () => (await analyticsApi.clientDetail(id, from, to)).data.data!,
    enabled: !!id,
  })
}

export function useAnalyticsRevenue(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'revenue', from, to],
    queryFn: async () => (await analyticsApi.revenue(from, to)).data.data!,
  })
}

export function useAnalyticsOnboarding(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'onboarding', from, to],
    queryFn: async () => (await analyticsApi.onboarding(from, to)).data.data!,
  })
}

export function useAnalyticsClients(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'clients', from, to],
    queryFn: async () => (await analyticsApi.clients(from, to)).data.data!,
  })
}

export function useAnalyticsNotifications(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'notifications', from, to],
    queryFn: async () => (await analyticsApi.notifications(from, to)).data.data!,
  })
}

export function useAnalyticsHealth() {
  return useQuery({
    queryKey: ['analytics', 'health'],
    queryFn: async () => (await analyticsApi.health()).data.data!,
    refetchInterval: 60_000,
  })
}

export function useGeographicAnalytics(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'geographic', from, to],
    queryFn: async () => (await analyticsApi.geographic(from, to)).data.data!,
  })
}

export function useSearchAnalytics(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'search', from, to],
    queryFn: async () => (await analyticsApi.search(from, to)).data.data!,
  })
}

export function useSupportAnalytics(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'support', from, to],
    queryFn: () => supportAnalyticsApi.getOverview(from, to),
  })
}

export function useCohorts(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'cohorts', from, to],
    queryFn: async () => (await analyticsApi.cohorts(from, to)).data.data!,
  })
}

export function useTrustSafety() {
  return useQuery({
    queryKey: ['analytics', 'trust-safety'],
    queryFn: async () => (await analyticsApi.trustSafety()).data.data!,
  })
}

export function useBookingFunnel(from: string, to: string) {
  return useQuery({
    queryKey: ['analytics', 'booking-funnel', from, to],
    queryFn: async () => (await analyticsApi.bookingFunnel(from, to)).data.data!,
  })
}
