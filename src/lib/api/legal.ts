import { api } from './helpers'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'

/**
 * Operator identity disclosure block from `/actuator/info`. Backend exposes
 * via `info.legal.*` properties (see `application.yml`); blank values
 * pre-ООО render as a graceful fallback message in `LegalFooter`.
 */
export interface LegalIdentityInfo {
  entityName: string
  entityInn: string
  entityOgrn: string
  entityAddress: string
  supportEmail: string
}

/**
 * Public legal-document descriptor. Backend persists in V39
 * `legal_documents` table; surfaced via `GET /api/v1/public/legal/documents`.
 *
 * `type` is one of: TERMS / PRIVACY / PD_CONSENT / COOKIE_POLICY /
 * MASTER_TERMS / REFUND_POLICY / AGE_DECLARATION.
 */
export interface LegalDocumentSummary {
  id: string
  type: string
  version: number
  locale: string
  effectiveAt: string
  contentUrl: string
  contentHash: string
}

export interface UserLegalAcceptance {
  id: string
  documentId: string
  documentType: string
  documentVersion: number
  acceptedAt: string
  withdrawnAt: string | null
}

export const legalApi = {
  /**
   * Operator identity from `/actuator/info`. Uses plain fetch (not the
   * axios `api` instance) because actuator endpoints live at the root,
   * not under `/api/v1`. Returns null on any error so `LegalFooter` can
   * render its pre-ООО fallback gracefully.
   */
  async getIdentity(signal?: AbortSignal): Promise<LegalIdentityInfo | null> {
    try {
      const res = await fetch(`${API_BASE}/actuator/info`, { signal, credentials: 'include' })
      if (!res.ok) return null
      const json = await res.json()
      const legal = json?.legal
      if (!legal || typeof legal !== 'object') return null
      return {
        entityName: legal.entityName ?? legal['entity-name'] ?? '',
        entityInn: legal.entityInn ?? legal['entity-inn'] ?? '',
        entityOgrn: legal.entityOgrn ?? legal['entity-ogrn'] ?? '',
        entityAddress: legal.entityAddress ?? legal['entity-address'] ?? '',
        supportEmail: legal.supportEmail ?? legal['support-email'] ?? '',
      }
    } catch {
      return null
    }
  },

  /**
   * Current legal documents (one per type per locale). Public endpoint —
   * no authentication required. Used to render the registration form
   * checkboxes (each acceptance maps to a document ID).
   */
  async listCurrentDocuments(locale = 'ru'): Promise<LegalDocumentSummary[]> {
    const res = await api.get<{ data: LegalDocumentSummary[] }>(`/public/legal/documents`, {
      params: { locale },
    })
    return res.data.data
  },

  /**
   * Authenticated user's acceptance log.
   */
  async listMyAcceptances(): Promise<UserLegalAcceptance[]> {
    const res = await api.get<{ data: UserLegalAcceptance[] }>(`/app/legal/acceptances`)
    return res.data.data
  },

  /**
   * Atomic acceptance write. Sends document IDs the user just accepted on the
   * registration form / re-acceptance modal. Backend records them with
   * IP / UA / requestId audit (Guardrail 2).
   */
  async recordAcceptances(documentIds: string[]): Promise<UserLegalAcceptance[]> {
    const res = await api.post<{ data: UserLegalAcceptance[] }>(`/app/legal/acceptances`, {
      documentIds,
    })
    return res.data.data
  },

  /**
   * Document types where the user's latest acceptance is below the current
   * version. Drives the Sprint 4 re-acceptance modal.
   */
  async listRequired(locale = 'ru'): Promise<string[]> {
    const res = await api.get<{ data: string[] }>(`/app/legal/required`, {
      params: { locale },
    })
    return res.data.data
  },
}
