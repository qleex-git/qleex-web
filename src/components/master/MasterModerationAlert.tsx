'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { Ban, AlertTriangle, ChevronRight, LifeBuoy } from 'lucide-react'
import { mastersApi } from '@/lib/api'
import { useHostContext } from '@/hooks/useHostContext'
import { toCtxPath } from '@/lib/urls'
import { MODERATION_CATEGORY_LABELS } from './ModerationBanner'

const SUPPORT_EMAIL = 'hello@qleex.com'

// Per-category, plain-language "what to do next" — turns a verdict code into a concrete fix, the way
// Etsy/Airbnb explain a listing/account restriction instead of showing a bare reason.
const FIX_HINTS: Record<string, string> = {
  CONTACT_INFO_IN_PROFILE:
    'Уберите телефон, мессенджеры и ссылки из описания и названий услуг — клиенты связываются с вами через Qleex.',
  STOCK_OR_NOT_OWN_PHOTO: 'Замените чужие или стоковые фото на свои реальные работы.',
  PHOTO_QUALITY: 'Загрузите чёткие, хорошо освещённые фотографии ваших работ.',
  INCOMPLETE_PROFILE: 'Заполните услуги, расписание и описание — так профиль пройдёт проверку.',
  WRONG_CATEGORY: 'Выберите категорию, которая точно описывает ваши услуги.',
  INAPPROPRIATE_CONTENT: 'Уберите недопустимый контент из профиля, фотографий и описаний.',
  PROHIBITED_OR_UNLICENSED_SERVICE: 'Уберите запрещённые или требующие лицензии услуги.',
  SUSPECTED_FRAUD: 'Напишите в поддержку — мы подтвердим вашу личность и снимем ограничение.',
  OTHER: 'Проверьте профиль на соответствие правилам или напишите в поддержку.',
}

/**
 * Global, can't-miss moderation alert for the two business-blocking states — REJECTED and BLOCKED.
 * Mounted in the master layout (above all page content, on every page) so a master always knows their
 * profile is offline and exactly what to do — instead of finding it buried in one tab. PENDING and
 * APPROVED render nothing here: PENDING keeps its richer in-page timeline; APPROVED means the profile
 * is live. Reads the same ['master','me'] query the sidebar/dashboard already cache → no extra fetch.
 */
export function MasterModerationAlert() {
  const ctx = useHostContext()
  const { data: profile } = useQuery({
    queryKey: ['master', 'me'],
    queryFn: () => mastersApi.getMyProfile().then((r) => r.data.data),
    retry: false,
    staleTime: 30_000,
  })

  const status = profile?.moderationStatus
  if (status !== 'REJECTED' && status !== 'BLOCKED') return null

  const blocked = status === 'BLOCKED'
  const category = profile?.moderationReasonCategory
  const categoryLabel = category ? MODERATION_CATEGORY_LABELS[category] ?? category : null
  const note = profile?.moderationReasonNote?.trim() || null
  const fixHint = category ? FIX_HINTS[category] ?? FIX_HINTS.OTHER : null

  // Pre-filled support mail: subject + body carry just enough context (display name + verdict) that the
  // master can hit send — no bare "email us" dead end. No PII beyond what they already gave us.
  const subject = blocked ? 'Оспорить блокировку профиля' : 'Вопрос по проверке профиля'
  const body =
    'Здравствуйте!\n\n' +
    `Профиль: ${profile?.displayName ?? ''}\n` +
    `Статус: ${blocked ? 'заблокирован' : 'отклонён'}\n` +
    `Причина: ${categoryLabel ?? '—'}\n\n` +
    'Опишите ситуацию: \n'
  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

  // Severity gradient: REJECTED = fixable (amber warning), BLOCKED = business-stopping (red error).
  const tone = blocked
    ? { wrap: 'border-state-error/30 bg-state-error/[0.04]', chip: 'bg-state-error/10 text-state-error', title: 'text-state-error', Icon: Ban }
    : { wrap: 'border-state-warning/30 bg-state-warning/[0.06]', chip: 'bg-state-warning/10 text-state-warning', title: 'text-state-warning', Icon: AlertTriangle }
  const Icon = tone.Icon

  return (
    <div
      data-testid={blocked ? 'master-moderation-blocked' : 'master-moderation-rejected'}
      role="alert"
      className={`mb-4 rounded-2xl border ${tone.wrap} p-4 sm:p-5`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone.chip}`}>
          <Icon size={18} />
        </span>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div>
            <p className={`font-display text-base font-semibold ${tone.title}`}>
              {blocked ? 'Профиль заблокирован' : 'Профиль не прошёл проверку'}
            </p>
            <p className="mt-0.5 text-sm text-foreground/70">
              {blocked
                ? 'Профиль скрыт из каталога — клиенты не могут вас найти и записаться. Уже созданные записи сохранены.'
                : 'Пока профиль не пройдёт проверку, он не публикуется в каталоге и не виден клиентам.'}
            </p>
          </div>

          {(categoryLabel || note || fixHint) && (
            <div className="space-y-1 rounded-xl border border-black/[0.06] bg-white/70 p-3 text-sm">
              {categoryLabel && (
                <p className="text-foreground">
                  <span className="text-foreground/50">Причина:</span> <span className="font-medium">{categoryLabel}</span>
                </p>
              )}
              {note && <p className="text-foreground/60">«{note}»</p>}
              {fixHint && (
                <p className="text-foreground/80">
                  <span className="text-foreground/50">Как исправить:</span> {fixHint}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Link
              href={toCtxPath('master', '/profile', ctx)}
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
            >
              {blocked ? 'Открыть и исправить профиль' : 'Исправить профиль'} <ChevronRight size={14} />
            </Link>
            <a
              href={mailto}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-rest bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-tinted"
            >
              <LifeBuoy size={14} /> {blocked ? 'Оспорить решение' : 'Написать в поддержку'}
            </a>
            {!blocked && (
              <span className="text-xs text-foreground/50">После сохранения профиль снова уйдёт на проверку.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
