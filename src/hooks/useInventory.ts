import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { toast } from 'sonner'
import { handleMutationError } from '@/lib/handle-mutation-error'
import type { UpsertInventoryItem, ServiceMaterialLine, ReceiveStock, UpsertSupplier } from '@/types/api'

/** #11 Инкр.4 — master inventory items + per-service BOM. Gated by NEXT_PUBLIC_INVENTORY_ENABLED. */

const ITEMS_KEY = ['master', 'inventory', 'items'] as const

export function useInventoryItems(enabled = true) {
  return useQuery({
    queryKey: ITEMS_KEY,
    queryFn: () => mastersApi.getInventoryItems().then((r) => r.data.data),
    staleTime: 30_000,
    enabled,
  })
}

/** Stock-movements ledger (Склад · Движения) — receipts / consumption / adjustments / sales. */
export function useInventoryMovements() {
  return useQuery({
    queryKey: ['master', 'inventory', 'movements'],
    queryFn: () => mastersApi.getInventoryMovements(),
    staleTime: 30_000,
  })
}

const SUPPLIERS_KEY = ['master', 'inventory', 'suppliers'] as const

export function useSuppliers(enabled = true) {
  return useQuery({
    queryKey: SUPPLIERS_KEY,
    queryFn: () => mastersApi.getSuppliers(),
    staleTime: 60_000,
    enabled,
  })
}

export function useReceiveStock() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, data }: { itemId: string; data: ReceiveStock }) => mastersApi.receiveStock(itemId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ITEMS_KEY })
      qc.invalidateQueries({ queryKey: ['master', 'inventory', 'movements'] })
      toast.success('Приёмка проведена')
    },
    onError: (err) => handleMutationError(err),
  })
}

export function useCreateSupplier() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpsertSupplier) => mastersApi.createSupplier(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: SUPPLIERS_KEY }); toast.success('Поставщик добавлен') },
    onError: (err) => handleMutationError(err),
  })
}

export function useDeleteSupplier() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => mastersApi.deleteSupplier(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: SUPPLIERS_KEY }); toast.success('Поставщик удалён') },
    onError: (err) => handleMutationError(err),
  })
}

export function useCreateInventoryItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: UpsertInventoryItem) => mastersApi.createInventoryItem(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ITEMS_KEY })
      toast.success('Материал добавлен')
    },
    onError: (err) => handleMutationError(err),
  })
}

export function useUpdateInventoryItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpsertInventoryItem }) => mastersApi.updateInventoryItem(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ITEMS_KEY })
      toast.success('Материал обновлён')
    },
    onError: (err) => handleMutationError(err),
  })
}

export function useDeleteInventoryItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => mastersApi.deleteInventoryItem(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ITEMS_KEY })
      toast.success('Материал удалён')
    },
    onError: (err) => handleMutationError(err),
  })
}

/** BOM (bill of materials) for a single service. `null` serviceId keeps the query idle. */
export function useServiceMaterials(serviceId: string | null) {
  return useQuery({
    queryKey: ['master', 'inventory', 'service-materials', serviceId],
    queryFn: () => (serviceId ? mastersApi.getServiceMaterials(serviceId).then((r) => r.data.data) : Promise.resolve([])),
    enabled: !!serviceId,
    staleTime: 30_000,
  })
}

export function useSetServiceMaterials() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ serviceId, materials }: { serviceId: string; materials: ServiceMaterialLine[] }) =>
      mastersApi.setServiceMaterials(serviceId, materials),
    onSuccess: (_res, { serviceId }) => {
      qc.invalidateQueries({ queryKey: ['master', 'inventory', 'service-materials', serviceId] })
      toast.success('Состав услуги сохранён')
    },
    onError: (err) => handleMutationError(err),
  })
}
