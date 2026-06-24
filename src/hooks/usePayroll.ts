'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { mastersApi } from '@/lib/api/masters'
import { handleMutationError } from '@/lib/handle-mutation-error'
import type { UpsertPayrollConfig } from '@/types/api'

export function usePayrollStaff(enabled = true) {
  return useQuery({
    queryKey: ['master', 'payroll', 'staff'],
    queryFn: () => mastersApi.getPayrollStaff(),
    staleTime: 30_000,
    enabled,
  })
}

export function usePayrollStatements(salonMasterId: string | null) {
  return useQuery({
    queryKey: ['master', 'payroll', 'statements', salonMasterId],
    queryFn: () => mastersApi.getPayrollStatements(salonMasterId!),
    enabled: !!salonMasterId,
    staleTime: 30_000,
  })
}

export function useSetPayrollConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ salonMasterId, data }: { salonMasterId: string; data: UpsertPayrollConfig }) =>
      mastersApi.setPayrollConfig(salonMasterId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['master', 'payroll', 'staff'] })
      toast.success('Схема оплаты сохранена')
    },
    onError: (err) => handleMutationError(err),
  })
}

export function useGeneratePayrollStatement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ salonMasterId, from, to }: { salonMasterId: string; from: string; to: string }) =>
      mastersApi.generatePayrollStatement(salonMasterId, from, to),
    onSuccess: (_res, { salonMasterId }) => {
      qc.invalidateQueries({ queryKey: ['master', 'payroll', 'statements', salonMasterId] })
      toast.success('Ведомость сформирована')
    },
    onError: (err) => handleMutationError(err),
  })
}
