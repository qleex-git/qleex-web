'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { mastersApi } from '@/lib/api/masters'
import { handleMutationError } from '@/lib/handle-mutation-error'
import type { UpsertExpense } from '@/types/api'

/** P&L over the range (доход + retail − себестоимость − расходы) with MoM deltas. */
export function useFinancePnl(from: string, to: string) {
  return useQuery({
    queryKey: ['master', 'finance', 'pnl', from, to],
    queryFn: () => mastersApi.getFinancePnl(from, to),
    staleTime: 30_000,
  })
}

/** Operations journal («касса») — chronological money feed; net ties to the P&L. */
export function useFinanceJournal(from: string, to: string) {
  return useQuery({
    queryKey: ['master', 'finance', 'journal', from, to],
    queryFn: () => mastersApi.getFinanceJournal(from, to),
    staleTime: 30_000,
  })
}

/** Net-profit trend for the last N months — for the dashboard sparkline. */
export function useFinancePnlMonthly(months = 12) {
  return useQuery({
    queryKey: ['master', 'finance', 'monthly', months],
    queryFn: () => mastersApi.getFinancePnlMonthly(months),
    staleTime: 60_000,
  })
}

export function useExpenses(from: string, to: string) {
  return useQuery({
    queryKey: ['master', 'finance', 'expenses', from, to],
    queryFn: () => mastersApi.getExpenses(from, to),
    staleTime: 30_000,
  })
}

/** Invalidate every finance read so P&L + journal + list all refresh after a write. */
function invalidateFinance(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['master', 'finance'] })
}

export function useCreateExpense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpsertExpense) => mastersApi.createExpense(data),
    onSuccess: () => {
      invalidateFinance(qc)
      toast.success('Расход добавлен')
    },
    onError: (err) => handleMutationError(err),
  })
}

export function useDeleteExpense() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => mastersApi.deleteExpense(id),
    onSuccess: () => {
      invalidateFinance(qc)
      toast.success('Расход удалён')
    },
    onError: (err) => handleMutationError(err),
  })
}
