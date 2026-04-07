'use client'

import { useScrollReveal } from '@/features/home/hooks'
import { CATEGORIES } from '@/features/home/constants'

export function CategoriesSection() {
  const { ref: sectionRef, visible } = useScrollReveal()

  return (
    <section className="py-12 sm:py-16" ref={sectionRef}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div
          className="flex flex-wrap justify-center gap-3 sm:gap-4"
          style={{
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(16px)',
            transition: 'opacity 0.6s ease, transform 0.6s ease',
          }}
        >
          {CATEGORIES.map(cat => (
            <button
              key={cat.label}
              className="rounded-full border border-border-interactive bg-white px-5 py-2.5 text-sm font-medium text-text-deep transition-all hover:border-border-focus hover:bg-surface-tinted hover:shadow-sm"
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
