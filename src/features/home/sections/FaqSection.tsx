'use client'

import { useAuthSheetStore } from '@/stores/auth-sheet'
import { FAQ_ITEMS } from '@/features/home/constants'

export function FaqSection() {
  const openAuth = useAuthSheetStore((s) => s.openAuth)
  return (
    <section className="py-16 bg-surface-base sm:py-24">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <h2
          className="mb-10 text-center font-display text-2xl font-semibold text-foreground sm:mb-14 sm:text-3xl"
        >
          Частые вопросы
        </h2>

        <div className="flex flex-col gap-3">
          {FAQ_ITEMS.map((item, i) => (
            <details
              key={i}
              className="group overflow-hidden rounded-2xl border border-border-rest bg-card transition-colors open:border-border-interactive open:shadow-sm"
            >
              <summary className="flex cursor-pointer items-center justify-between gap-4 px-7 py-5 text-base font-bold text-foreground [&::-webkit-details-marker]:hidden">
                {item.q}
                <svg
                  width="18" height="18" viewBox="0 0 18 18" fill="none"
                  className="shrink-0 text-text-muted transition-transform duration-300 group-open:rotate-180"
                >
                  <path d="M4.5 7l4.5 4.5L13.5 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <div className="px-7 pb-6 text-sm leading-relaxed text-text-deep">
                {item.a === 'master-cta' ? (
                  <>
                    <p>Создайте аккаунт, укажите услуги и расписание — мы проверим профиль и откроем доступ к записям. Обычно это занимает до 24 часов.</p>
                    <button
                      onClick={() => openAuth({ registrationContext: 'MASTER' })}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-2.5 text-sm font-bold text-background transition-transform hover:scale-[1.03] active:scale-[0.98]"
                    >
                      Создать профиль мастера
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 7h8m0 0L8 4m3 3L8 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </button>
                  </>
                ) : item.a}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
