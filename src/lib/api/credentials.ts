import { api } from './helpers'
import type { ApiResponse, MasterCredentialDto, MasterCredentialKind } from '@/types/api'

/**
 * Master trust documents («Документы»): diplomas, certificates, licenses shown
 * on the public profile. Owner CRUD lives under `/app/masters/me/credentials`
 * (MASTER-only, 20-item cap); the public read is `/public/masters/{id}/credentials`.
 * Mirrors the portfolio api on `mastersApi` — image + `storageKey` come from the
 * SAME presigned-upload flow (`useUpload` → `{ publicUrl, key }`).
 *
 * Metadata is edited via a full-replace PUT (`update`) — the image/url are
 * immutable server-side (delete + re-add to change the file, same as portfolio).
 */
export interface CreateMasterCredential {
  title: string
  kind: MasterCredentialKind
  url: string
  storageKey?: string
  issuer?: string | null
  issuedYear?: number | null
}

export interface UpdateMasterCredential {
  title: string
  kind: MasterCredentialKind
  issuer?: string | null
  issuedYear?: number | null
}

export const masterCredentialsApi = {
  /** Owner list — every credential regardless of moderation status. */
  list: () =>
    api.get<ApiResponse<MasterCredentialDto[]>>('/app/masters/me/credentials'),

  create: (data: CreateMasterCredential) =>
    api.post<ApiResponse<MasterCredentialDto>>('/app/masters/me/credentials', data),

  update: (id: string, data: UpdateMasterCredential) =>
    api.put<ApiResponse<MasterCredentialDto>>(`/app/masters/me/credentials/${id}`, data),

  remove: (id: string) =>
    api.delete<ApiResponse<null>>(`/app/masters/me/credentials/${id}`),

  /** Full ordered id list — index becomes the new `sortOrder`. Backend field: `credentialIds`. */
  reorder: (credentialIds: string[]) =>
    api.put<ApiResponse<MasterCredentialDto[]>>('/app/masters/me/credentials/reorder', { credentialIds }),

  /** Public read for a master's profile — shown as a trust block. */
  listForMaster: (masterId: string) =>
    api.get<ApiResponse<MasterCredentialDto[]>>(`/public/masters/${masterId}/credentials`),
}
