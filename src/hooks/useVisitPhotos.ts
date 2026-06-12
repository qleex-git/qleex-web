import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { mastersApi } from '@/lib/api'
import { isAllowedUploadUrl, normalizeImageType, validateImageFile } from '@/lib/upload-api'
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
      // Validate up front (size + type) and canonicalize image/jpg → image/jpeg so the backend
      // (jpeg/png/webp only) accepts it and the S3 signature matches the PUT header.
      const validationError = validateImageFile(file)
      if (validationError) throw new Error(validationError)
      const contentType = normalizeImageType(file.type)

      // Step 1: Request presigned URL (signed for contentType)
      const res = await mastersApi.requestPhotoUpload(clientId, {
        bookingId,
        type,
        contentType,
      })
      const { uploadUrl, photoId } = res.data.data!

      // Step 2: Validate + upload to S3 via presigned URL (raw fetch, no auth header)
      if (!isAllowedUploadUrl(uploadUrl)) {
        throw new Error('Upload blocked: disallowed host')
      }
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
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
    onError: (err) => {
      // Surface validation messages (size/format) verbatim; fall back to a generic message otherwise.
      const msg = err instanceof Error && /МБ|формат/i.test(err.message)
        ? err.message
        : 'Не удалось загрузить фото. Попробуйте ещё раз'
      toast.error(msg)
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
