'use client'

import Link from 'next/link'
import { COLLECTIONS } from '@/features/home/constants'

export function CollectionsSection() {
  return (
    <section className="pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2
          className="mb-8 font-display text-2xl font-semibold text-foreground sm:mb-10 sm:text-3xl"
        >
          Подборки
        </h2>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {COLLECTIONS.map((c, i) => {
            const isLast = i === COLLECTIONS.length - 1
            const card = (
              <a
                key={c.title}
                href="#"
                className="group flex flex-col overflow-hidden rounded-2xl shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
                style={{ border: '1px solid var(--q-border-rest)' }}
              >
                <div className="relative h-36 sm:h-40" style={{ background: c.gradient }}>
                  <span className="absolute bottom-3 left-4 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold text-white/90 backdrop-blur-sm">
                    {c.count} мастеров
                  </span>
                </div>
                <div className="flex flex-1 flex-col bg-white p-5">
                  <h3 className="font-display text-base font-bold text-foreground sm:text-lg">
                    {c.title}
                  </h3>
                  <p className="mt-1 text-xs text-text-muted">{c.desc}</p>
                </div>
              </a>
            )

            if (!isLast) return card

            return (
              <div key={c.title} className="relative">
                {card}
                <Link href="/masters" className="absolute -right-6 top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-border-interactive bg-white text-text-deep shadow-lg transition-all hover:bg-surface-tinted hover:shadow-xl">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <path d="M7 4l5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
