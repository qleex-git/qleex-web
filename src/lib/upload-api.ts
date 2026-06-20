import { mastersApi, reviewsApi } from './api'

// Kept in sync with backend MediaUploadPolicy.ALLOWED_IMAGE_TYPES.
// GIF intentionally excluded — image processing pipeline does not handle animated formats.
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20 MB — keep in sync with backend MediaUploadPolicy.MAX_FILE_SIZE

// Allowed upload hosts:
//   - prod: ONLY Yandex Object Storage. A misconfigured backend that issues presigned
//     URLs to attacker-controlled subdomains must not be honoured by the client.
//   - dev/test: MinIO via localhost / 127.0.0.1.
// Gate the loopback hosts on NODE_ENV so a stray prod build with bad envs cannot
// be steered to a local host even if a presigned URL points there.
const PROD_UPLOAD_HOSTS = ['storage.yandexcloud.net']
const DEV_UPLOAD_HOSTS = [...PROD_UPLOAD_HOSTS, 'localhost', '127.0.0.1']

export function isAllowedUploadUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
    if (parsed.protocol === 'http:' && process.env.NODE_ENV === 'production') return false
    const { hostname } = parsed
    const allowedHosts = process.env.NODE_ENV === 'production' ? PROD_UPLOAD_HOSTS : DEV_UPLOAD_HOSTS
    return allowedHosts.some(
      (h) => hostname === h || hostname.endsWith(`.${h}`),
    )
  } catch {
    return false
  }
}

/**
 * UX-only validation. `file.type` is browser-controlled and easily spoofed —
 * NEVER rely on this for security. Backend enforces:
 *   - Content-Type whitelist on the presigned-URL request (UploadController)
 *   - Magic-byte verification on the uploaded object (ImageProcessingHandler.kt)
 * This function exists to surface a friendly error before the user waits on a network round-trip.
 */
export function validateImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return 'Допустимые форматы: JPEG, PNG, WebP'
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'Файл не должен превышать 20 МБ'
  }
  return null
}

/**
 * Canonicalize a browser-reported image MIME for the wire. `image/jpg` is a common but
 * INVALID alias some pickers emit for `.jpg` files; the backend (MediaUploadPolicy /
 * VisitPhotoService / review) only accepts `image/jpeg`, and S3 signs the exact Content-Type,
 * so the presign request AND the PUT header must both use the canonical form. Use this anywhere
 * a File's type is sent to the backend or S3.
 */
export function normalizeImageType(type: string): string {
  return type === 'image/jpg' ? 'image/jpeg' : type
}

export async function uploadImageToS3(file: File): Promise<{ publicUrl: string; key: string }> {
  const contentType = normalizeImageType(file.type)

  // 1. Get presigned URL from backend (signed for `contentType`)
  const { data: resp } = await mastersApi.getPresignedUploadUrl(contentType, file.size)
  const { uploadUrl, publicUrl, key } = resp.data!

  // 2. Validate upload URL before sending file data
  if (!isAllowedUploadUrl(uploadUrl)) {
    throw new Error('Upload blocked: disallowed host')
  }

  // 3. Upload directly to S3/MinIO — no auth headers, raw binary PUT. Content-Type MUST match
  //    what the backend signed (contentType), else S3 returns 403 SignatureDoesNotMatch.
  const uploadResp = await fetch(uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': contentType },
  })

  if (!uploadResp.ok) {
    throw new Error(`Upload failed: ${uploadResp.status} ${uploadResp.statusText}`)
  }

  return { publicUrl, key }
}

/**
 * Upload a review photo via the review presign namespace and return its storage
 * key (passed to reviewsApi.create as photoStorageKeys). Content-Type must match
 * the signed type or S3 rejects with 403 SignatureDoesNotMatch.
 */
export async function uploadReviewPhoto(file: File): Promise<string> {
  const contentType = normalizeImageType(file.type)
  const { data: resp } = await reviewsApi.getUploadUrl(contentType)
  const { uploadUrl, storageKey } = resp.data!
  if (!isAllowedUploadUrl(uploadUrl)) throw new Error('Upload blocked: disallowed host')

  const uploadResp = await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': contentType } })
  if (!uploadResp.ok) throw new Error(`Upload failed: ${uploadResp.status} ${uploadResp.statusText}`)

  return storageKey
}

/** Read an image file's natural dimensions (best-effort; 0×0 on failure). */
function readImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => { URL.revokeObjectURL(url); resolve({ width: img.naturalWidth, height: img.naturalHeight }) }
    img.onerror = () => { URL.revokeObjectURL(url); resolve({ width: 0, height: 0 }) }
    img.src = url
  })
}

/** Upload a chat photo (purpose=chat namespace) and return what the chat message needs. */
export async function uploadChatImage(
  file: File,
): Promise<{ key: string; contentType: string; width: number; height: number }> {
  const contentType = normalizeImageType(file.type)
  const { data: resp } = await mastersApi.getPresignedUploadUrl(contentType, file.size, 'chat')
  const { uploadUrl, key } = resp.data!
  if (!isAllowedUploadUrl(uploadUrl)) throw new Error('Upload blocked: disallowed host')

  const size = await readImageSize(file)
  const uploadResp = await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': contentType } })
  if (!uploadResp.ok) throw new Error(`Upload failed: ${uploadResp.status} ${uploadResp.statusText}`)

  return { key, contentType, width: size.width, height: size.height }
}
