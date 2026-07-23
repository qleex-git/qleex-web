'use client'

import { useScrollReveal } from '@/features/home/hooks'
import { GradientText } from '@/components/shared/GradientText'

export function HowItWorksSection() {
  const { ref: sectionRef, visible } = useScrollReveal()

  return (
    <section className="py-16 sm:py-24" ref={sectionRef}>
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        {/* Title */}
        <div className="mb-12 text-center sm:mb-16">
          <h2
            className="font-display text-2xl font-semibold text-foreground sm:text-3xl lg:text-4xl"
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? 'translateY(0)' : 'translateY(16px)',
              transition: 'opacity 0.5s ease, transform 0.5s ease',
            }}
          >
            От поиска до записи —{' '}
            <GradientText>30 секунд</GradientText>
          </h2>
          <p
            className="mx-auto mt-3 max-w-md text-sm text-text-secondary sm:text-base"
            style={{
              opacity: visible ? 1 : 0,
              transition: 'opacity 0.5s ease 0.15s',
            }}
          >
            Никаких звонков. Всего 3 клика.
          </p>
        </div>

        {/* Timeline */}
        <div className="relative">
          {/* Connecting line */}
          <div className="absolute left-[calc(16.66%+28px)] right-[calc(16.66%+28px)] top-[36px] hidden h-[2px] bg-border-gold sm:block" />
          <div
            className="absolute left-[calc(16.66%+28px)] top-[36px] hidden h-[2px] sm:block"
            style={{
              width: visible ? 'calc(66.66% - 56px)' : '0%',
              background: 'linear-gradient(90deg, var(--q-primary) 0%, var(--q-accent) 100%)',
              transition: 'width 1.5s cubic-bezier(0.16, 1, 0.3, 1) 0.4s',
            }}
          />

          <div className="grid grid-cols-1 gap-10 sm:grid-cols-3 sm:gap-6">
            {[
              {
                title: 'Найдите услугу',
                desc: 'Введите название или выберите категорию из каталога',
                active: true,
                bg: 'var(--q-primary)',
                shadow: '0 8px 28px color-mix(in srgb, var(--q-primary) 30%, transparent)',
                icon: (
                  <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                    <path d="M16 16L23 23" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                ),
              },
              {
                title: 'Выберите мастера',
                desc: 'Оцените портфолио, рейтинг и реальные отзывы клиентов',
                active: true,
                bg: 'linear-gradient(135deg, var(--q-primary) 0%, var(--q-accent) 100%)',
                shadow: '0 8px 28px color-mix(in srgb, var(--q-primary) 25%, transparent), 0 4px 12px color-mix(in srgb, var(--q-accent) 15%, transparent)',
                icon: (
                  <svg width="26" height="26" viewBox="0 0 26 26" fill="none">
                    <circle cx="13" cy="9" r="5" stroke="currentColor" strokeWidth="2" />
                    <path d="M4 23c0-4 4-7.5 9-7.5s9 3.5 9 7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                ),
              },
              {
                title: 'Готово!',
                desc: 'Запись подтверждена. Напоминание придёт автоматически.',
                active: true,
                bg: 'var(--gradient-gold-step)',
                shadow: '0 8px 32px color-mix(in srgb, var(--q-accent) 40%, transparent), 0 2px 8px rgba(184, 150, 12, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
                icon: (
                  <svg width="38" height="38" viewBox="0 0 38 38" fill="none">
                    <path d="M11 19.5l5.5 6 10.5-12.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M30 6l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5z" fill="currentColor" opacity="0.5" />
                    <path d="M33 13l.3.9.9.3-.9.3-.3.9-.3-.9-.9-.3.9-.3.3-.9z" fill="currentColor" opacity="0.35" />
                  </svg>
                ),
              },
            ].map((step, i) => (
              <div
                key={step.title}
                className="flex flex-col items-center text-center"
                style={{
                  opacity: visible ? 1 : 0,
                  transform: visible ? 'translateY(0)' : 'translateY(20px)',
                  transition: `opacity 0.5s ease ${0.2 + i * 0.25}s, transform 0.5s ease ${0.2 + i * 0.25}s`,
                }}
              >
                {/* Circle with optional outer ring */}
                <div
                  className="relative z-10 flex items-center justify-center rounded-full"
                  style={{
                    width: 82,
                    height: 82,
                    background: 'transparent',
                    border: i === 2 ? '2px solid color-mix(in srgb, var(--q-accent) 35%, transparent)' : '2px solid transparent',
                    padding: 3,
                    transition: 'all 0.3s ease',
                  }}
                >
                <div
                  className="flex h-full w-full items-center justify-center rounded-full text-xl font-bold"
                  style={{
                    background: step.bg,
                    // The final "Готово!" badge (i===2) sits on a GOLD gradient —
                    // a white check there was ~1.9:1 (washed out). Dark ink on gold
                    // reads ~8:1. Steps 1–2 are violet → keep white.
                    color: i === 2 ? 'var(--q-on-accent)' : '#fff',
                    boxShadow: step.shadow,
                    transition: 'all 0.3s ease',
                  }}
                >
                  {step.icon}
                </div>
                </div>

                {/* Text */}
                <h3
                  className="mt-5 font-display text-base font-semibold text-foreground sm:text-xl"
                >
                  {step.title}
                </h3>
                <p className="mx-auto mt-2 max-w-[220px] text-sm leading-relaxed text-text-secondary">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
