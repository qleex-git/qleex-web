import { Clock, AlertCircle, Ban } from 'lucide-react'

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

export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'BLOCKED'

/**
 * Cabinet-facing moderation status banner — shared across the master dashboard,
 * profile editor, and /promote so a master always knows where their profile
 * stands. Populated only on the master's own private profile endpoint. APPROVED
 * (or undefined, e.g. moderation off) renders nothing — the profile is live.
 */
export function ModerationBanner({
  status,
  reasonCategory,
  reasonNote,
}: {
  status?: ModerationStatus
  reasonCategory?: string | null
  reasonNote?: string | null
}) {
  if (!status || status === 'APPROVED') return null

  if (status === 'PENDING') {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex gap-3" data-testid="moderation-banner-pending">
        <Clock size={20} className="shrink-0 text-amber-600 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-800">Профиль на проверке</p>
          <p className="text-sm text-amber-700">
            Обычно проверяем в течение 1 рабочего дня. После одобрения профиль появится в каталоге.
            Вы можете продолжать редактировать профиль.
          </p>
        </div>
      </div>
    )
  }

  if (status === 'REJECTED') {
    const categoryLabel = reasonCategory ? MODERATION_CATEGORY_LABELS[reasonCategory] ?? reasonCategory : null
    return (
      <div className="rounded-2xl border border-state-error/30 bg-state-error/5 p-4 flex gap-3" data-testid="moderation-banner-rejected">
        <AlertCircle size={20} className="shrink-0 text-state-error mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-state-error">Профиль отклонён</p>
          {categoryLabel && <p className="text-sm text-foreground">Причина: {categoryLabel}</p>}
          {reasonNote && <p className="text-sm text-text-muted">{reasonNote}</p>}
          <p className="text-sm text-state-error">
            Исправьте профиль и сохраните — он снова уйдёт на проверку.
          </p>
        </div>
      </div>
    )
  }

  // BLOCKED — terminal, no resubmit affordance.
  const categoryLabel = reasonCategory ? MODERATION_CATEGORY_LABELS[reasonCategory] ?? reasonCategory : null
  return (
    <div className="rounded-2xl border border-gray-300 bg-gray-100 p-4 flex gap-3" data-testid="moderation-banner-blocked">
      <Ban size={20} className="shrink-0 text-gray-600 mt-0.5" />
      <div className="space-y-1">
        <p className="font-semibold text-gray-800">Профиль заблокирован</p>
        {categoryLabel && <p className="text-sm text-foreground">Причина: {categoryLabel}</p>}
        {reasonNote && <p className="text-sm text-text-muted">{reasonNote}</p>}
        <p className="text-sm text-gray-600">
          Если вы считаете, что это ошибка, напишите в поддержку: hello@qleex.com
        </p>
      </div>
    </div>
  )
}
