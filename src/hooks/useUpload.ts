import { useState } from 'react'
import { uploadImageToS3, validateImageFile } from '@/lib/upload-api'

interface UploadResult {
  publicUrl: string
  key: string
}

interface UseUploadReturn {
  upload: (file: File) => Promise<UploadResult>
  isUploading: boolean
  error: string | null
}

export function useUpload(): UseUploadReturn {
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File): Promise<UploadResult> => {
    const validationError = validateImageFile(file)
    if (validationError) {
      setError(validationError)
      throw new Error(validationError)
    }

    setError(null)
    setIsUploading(true)
    try {
      const result = await uploadImageToS3(file)
      return result
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ошибка загрузки'
      setError(msg)
      throw err
    } finally {
      setIsUploading(false)
    }
  }

  return { upload, isUploading, error }
}
