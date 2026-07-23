import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { salonMastersApi, type SalonMasterSchedulePayload, type SalonMasterServicePayload } from '@/lib/api'
import type { SetScheduleConfigDto } from '@/types/api'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'

const KEY = ['salon', 'masters'] as const

export function useSalonMasters() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => salonMastersApi.list().then((r) => r.data.data!),
  })
}

export function useCreateSalonMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { displayName: string; avatarUrl?: string; bio?: string }) =>
      salonMastersApi.create(data),
    onSuccess: () => { toast.success('Мастер добавлен'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useUpdateSalonMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { id: string; displayName?: string; avatarUrl?: string; bio?: string }) => {
      const { id, ...rest } = data
      return salonMastersApi.update(id, rest)
    },
    onSuccess: () => { toast.success('Мастер обновлён'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useDeactivateSalonMaster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => salonMastersApi.deactivate(id),
    onSuccess: () => { toast.success('Мастер деактивирован'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useReplaceSalonMasterSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { id: string; slots: SalonMasterSchedulePayload[] }) =>
      salonMastersApi.replaceSchedule(data.id, data.slots),
    onSuccess: () => { toast.success('Расписание обновлено'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useSetSalonMasterScheduleConfig() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { id: string; payload: SetScheduleConfigDto }) =>
      salonMastersApi.setScheduleConfig(data.id, data.payload),
    onSuccess: () => { toast.success('График обновлён'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}

export function useReplaceSalonMasterServices() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: { id: string; services: SalonMasterServicePayload[] }) =>
      salonMastersApi.replaceServices(data.id, data.services),
    onSuccess: () => { toast.success('Услуги обновлены'); qc.invalidateQueries({ queryKey: KEY }) },
    onError: (err) => handleMutationError(err),
  })
}
