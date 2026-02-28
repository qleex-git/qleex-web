import { mastersApi } from './api'

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return 'Допустимые форматы: JPEG, PNG, WebP, GIF'
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'Файл не должен превышать 5 МБ'
  }
  return null
}

export async function uploadImageToS3(file: File): Promise<{ publicUrl: string; key: string }> {
  // 1. Get presigned URL from backend
  const { data: resp } = await mastersApi.getPresignedUploadUrl(file.type, file.size)
  const { uploadUrl, publicUrl, key } = resp.data!

  // 2. Upload directly to S3/MinIO — no auth headers, raw binary PUT
  const uploadResp = await fetch(uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type },
  })

  if (!uploadResp.ok) {
    throw new Error(`Upload failed: ${uploadResp.status} ${uploadResp.statusText}`)
  }

  return { publicUrl, key }
}
