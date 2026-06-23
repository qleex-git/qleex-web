import { useMutation } from '@tanstack/react-query'
import { contentApi, type GenerateContentRequest } from '@/lib/api'
import { handleMutationError } from '@/lib/handle-mutation-error'

/** Tier 2 #2 «AI-контент-студия». Gated by NEXT_PUBLIC_CONTENT_ENABLED (FE) + app.content.enabled (BE 404). */
export function useGenerateContent() {
  return useMutation({
    mutationFn: (data: GenerateContentRequest) => contentApi.generate(data).then((r) => r.data.data),
    onError: (err) => handleMutationError(err),
  })
}
