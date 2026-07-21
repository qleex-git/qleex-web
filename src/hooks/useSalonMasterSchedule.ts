import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salonMastersApi } from '@/lib/api'
import type { CreateScheduleExceptionRequest, SetVacationRequest, UpdateSlotStepRequest } from '@/types/api'
import { toast } from 'sonner'

// ── Schedule Exceptions ──

export function useSalonMasterExceptions(smId: string) {
  return useQuery({
    queryKey: ['salon-master', smId, 'exceptions'],
    queryFn: () => salonMastersApi.getExceptions(smId).then(r => r.data.data),
  })
}

export function useUpsertSalonMasterException(smId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateScheduleExceptionRequest) =>
      salonMastersApi.upsertException(smId, data).then(r => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['salon-master', smId, 'exceptions'] })
      toast.success('Исключение сохранено')
    },
    onError: () => toast.error('Не удалось сохранить исключение'),
  })
}

export function useDeleteSalonMasterException(smId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (excId: string) =>
      salonMastersApi.deleteException(smId, excId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['salon-master', smId, 'exceptions'] })
      toast.success('Исключение удалено')
    },
    onError: () => toast.error('Не удалось удалить исключение'),
  })
}

// ── Vacation ──

export function useSetSalonMasterVacation(smId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: SetVacationRequest) =>
      salonMastersApi.setVacation(smId, data).then(r => r.data.data),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['salon-masters'] })
      qc.invalidateQueries({ queryKey: ['salon-master', smId] })
      if (result?.affectedBookingsCount && result.affectedBookingsCount > 0) {
        toast.success(`Отпуск установлен. Затронуто записей: ${result.affectedBookingsCount}`)
      } else {
        toast.success('Отпуск обновлён')
      }
    },
    onError: () => toast.error('Не удалось установить отпуск'),
  })
}

// ── Buffer ──

export function useSetSalonMasterBuffer(smId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (bufferMinutes: number) =>
      salonMastersApi.setBuffer(smId, bufferMinutes).then(r => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['salon-masters'] })
      qc.invalidateQueries({ queryKey: ['salon-master', smId] })
    },
  })
}

// ── Slot step + type ──

/**
 * Salon-master counterpart of `mastersApi.updateSlotStep`. Unlike буфер (debounced
 * upstream, no toast) this one confirms: the two settings interact — picking the
 * «без окон» strategy makes the step stop applying — so a silent write would leave
 * the owner guessing which of the two actually landed.
 */
export function useSetSalonMasterSlotStep(smId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateSlotStepRequest) =>
      salonMastersApi.setSlotStep(smId, payload).then(r => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['salon-masters'] })
      qc.invalidateQueries({ queryKey: ['salon-master', smId] })
      toast.success('Настройки слотов сохранены')
    },
    onError: () => toast.error('Не удалось сохранить настройки слотов'),
  })
}

// ── Time Blocks ──

export function useSalonMasterTimeBlocks(smId: string, from: string, to: string) {
  return useQuery({
    queryKey: ['salon-master', smId, 'time-blocks', from, to],
    queryFn: () => salonMastersApi.getTimeBlocks(smId, from, to).then(r => r.data.data),
  })
}

export function useCreateSalonMasterTimeBlock(smId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { startsAt: string; endsAt: string; reason?: string }) =>
      salonMastersApi.createTimeBlock(smId, data).then(r => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['salon-master', smId, 'time-blocks'] })
      toast.success('Блок времени создан')
    },
    onError: () => toast.error('Не удалось создать блок времени'),
  })
}

export function useDeleteSalonMasterTimeBlock(smId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (blockId: string) =>
      salonMastersApi.deleteTimeBlock(smId, blockId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['salon-master', smId, 'time-blocks'] })
      toast.success('Блок времени удалён')
    },
    onError: () => toast.error('Не удалось удалить блок времени'),
  })
}

// ── Per-Master Stats ──

export function useSalonMasterDetailStats(smId: string, from: string, to: string) {
  return useQuery({
    queryKey: ['salon-master', smId, 'stats', from, to],
    queryFn: () => salonMastersApi.getStats(smId, from, to).then(r => r.data.data),
  })
}
