import { api } from './helpers'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'

/**
 * Сведения об операторе для подвала. Бэкенд отдаёт их в `/api/v1/public/config`
 * из свойств `app.legal.*` — теми же, что подставляются в подвал писем, поэтому
 * сайт и почта не могут разъехаться.
 *
 * `entityAddress` может быть пустым осознанно: у ИП это адрес места жительства.
 */
export interface LegalIdentityInfo {
  entityName: string
  entityInn: string
  entityOgrn: string
  entityAddress: string
  /** Наименование зарегистрировавшего органа — ЗоЗПП ст.9 п.1 абз.2 требует его от ИП. */
  entityRegistrar: string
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

/**
 * Подпись номера государственной регистрации: у ИП это ОГРНИП (15 цифр),
 * у юридического лица — ОГРН (13). Ошибка в подписи — не косметика: ЗоЗПП ст.9
 * различает сведения о регистрации юрлица и ИП, и «ОГРН 3269…» ввело бы
 * потребителя в заблуждение относительно организационно-правовой формы.
 *
 * Живёт рядом с типом, а не дублируется в подвале и в оферте.
 */
export function ogrnLabel(ogrn: string): 'ОГРНИП' | 'ОГРН' {
  return ogrn.trim().length === 15 ? 'ОГРНИП' : 'ОГРН'
}

export const legalApi = {
  /**
   * Сведения об операторе (149-ФЗ ст.10 ч.2, ЗоЗПП ст.9) из публичного конфига.
   *
   * Раньше читалось из `/actuator/info` — и это не работало на проде: nginx
   * отдаёт `/actuator/*` наружу 403 (`allow 127.0.0.1; deny all`), поэтому подвал
   * ВСЕГДА показывал заглушку «реквизиты будут опубликованы», сколько бы переменных
   * окружения ни задали (аудит 2026-07-31, проверено на живом сайте). Публичные
   * сведения теперь едут публичным эндпоинтом `/api/v1/public/config`.
   *
   * Возвращает null при любой ошибке — подвар рисует деградированный вариант.
   */
  async getIdentity(signal?: AbortSignal): Promise<LegalIdentityInfo | null> {
    try {
      const res = await fetch(`${API_BASE}/api/v1/public/config`, { signal, credentials: 'include' })
      if (!res.ok) return null
      const json = await res.json()
      const legal = json?.data?.legal
      if (!legal || typeof legal !== 'object') return null
      return {
        entityName: legal.entityName ?? '',
        entityInn: legal.entityInn ?? '',
        entityOgrn: legal.entityOgrn ?? '',
        entityAddress: legal.entityAddress ?? '',
        entityRegistrar: legal.entityRegistrar ?? '',
        supportEmail: legal.supportEmail ?? '',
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
