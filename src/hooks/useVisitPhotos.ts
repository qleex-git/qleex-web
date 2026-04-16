import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { isAllowedUploadUrl } from '@/lib/upload-api'
import { toast } from 'sonner'

export const VISIT_PHOTOS_KEY = (clientId: string) => ['visit-photos', clientId] as const

export function useVisitPhotos(clientId: string, bookingId?: string) {
  return useQuery({
    queryKey: [...VISIT_PHOTOS_KEY(clientId), bookingId],
    queryFn: () => mastersApi.listVisitPhotos(clientId, bookingId).then(r => r.data.data ?? []),
    enabled: !!clientId,
  })
}

export function useUploadVisitPhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ clientId, bookingId, type, file }: {
      clientId: string
      bookingId: string
      type: 'BEFORE' | 'AFTER'
      file: File
    }) => {
      // Step 1: Request presigned URL
      const res = await mastersApi.requestPhotoUpload(clientId, {
        bookingId,
        type,
        contentType: file.type,
      })
      const { uploadUrl, photoId } = res.data.data!

      // Step 2: Validate + upload to S3 via presigned URL (raw fetch, no auth header)
      if (!isAllowedUploadUrl(uploadUrl)) {
        throw new Error('Upload blocked: disallowed host')
      }
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      })
      if (!putRes.ok) throw new Error('Не удалось загрузить файл')

      // Step 3: Confirm upload
      await mastersApi.confirmPhotoUpload(clientId, photoId)
      return { clientId }
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: VISIT_PHOTOS_KEY(vars.clientId) })
      toast.success('Фото загружено')
    },
    onError: () => {
      toast.error('Не удалось загрузить фото. Попробуйте ещё раз')
    },
  })
}

export function useDeleteVisitPhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ clientId, photoId }: { clientId: string; photoId: string }) =>
      mastersApi.deleteVisitPhoto(clientId, photoId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: VISIT_PHOTOS_KEY(vars.clientId) })
      toast.success('Фото удалено')
    },
    onError: () => {
      toast.error('Не удалось удалить фото')
    },
  })
}
