import { Clock } from 'lucide-react'

// Rejection-category code → Russian label (mirrors the admin moderation taxonomy
// and the backend ModerationRejectionCategory enum).
export const MODERATION_CATEGORY_LABELS: Record<string, string> = {
  PHOTO_QUALITY: 'Качество фото',
  STOCK_OR_NOT_OWN_PHOTO: 'Чужие/стоковые фото',
  CONTACT_INFO_IN_PROFILE: 'Контакты в профиле',
  INCOMPLETE_PROFILE: 'Неполный профиль',
  WRONG_CATEGORY: 'Неверная категория',
  INAPPROPRIATE_CONTENT: 'Недопустимый контент',
  PROHIBITED_OR_UNLICENSED_SERVICE: 'Запрещённая/нелицензир. услуга',
  SUSPECTED_FRAUD: 'Подозрение на мошенничество',
  OTHER: 'Другое',
}

export type ModerationStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED'

/**
 * In-page PENDING notice — "профиль на проверке". The two business-blocking states (REJECTED and
 * BLOCKED) are handled globally by {@link MasterModerationAlert}, mounted in the master layout above
 * every page, so this component renders ONLY the PENDING state to avoid a duplicate banner. APPROVED /
 * undefined render nothing (profile live, or moderation off). The reason props are kept for callers'
 * back-compat but unused here — PENDING has no reason.
 */
export function ModerationBanner({
  status,
}: {
  status?: ModerationStatus
  reasonCategory?: string | null
  reasonNote?: string | null
}) {
  if (status !== 'PENDING') return null

  return (
    <div className="rounded-2xl border border-state-warning/30 bg-state-warning/10 p-4 flex gap-3" data-testid="moderation-banner-pending">
      <Clock size={20} className="shrink-0 text-state-warning mt-0.5" />
      <div className="space-y-1">
        <p className="font-semibold text-state-warning">Профиль на проверке</p>
        <p className="text-sm text-foreground/70">
          Обычно проверяем в течение 1 рабочего дня. После одобрения профиль появится в каталоге.
          Вы можете продолжать редактировать профиль.
        </p>
      </div>
    </div>
  )
}
