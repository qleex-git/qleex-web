import { mastersApi } from './api'

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5 MB

// Allowed upload hosts: MinIO (local) + Yandex Object Storage (prod)
const ALLOWED_UPLOAD_HOSTS = ['storage.yandexcloud.net', 'localhost', '127.0.0.1']

export function isAllowedUploadUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
    const { hostname } = parsed
    return ALLOWED_UPLOAD_HOSTS.some(
      (h) => hostname === h || hostname.endsWith(`.${h}`),
    )
  } catch {
    return false
  }
}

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

  // 2. Validate upload URL before sending file data
  if (!isAllowedUploadUrl(uploadUrl)) {
    throw new Error('Upload blocked: disallowed host')
  }

  // 3. Upload directly to S3/MinIO — no auth headers, raw binary PUT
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
