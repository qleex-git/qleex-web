'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

/**
 * Shared shell for legal pages (Sprint 3 stubs).
 *
 * Each stub page renders a heading + intro + a list of clauses. Final
 * lawyer-approved content lands in Sprint 3 — at MVP these stubs
 * surface the binding sections so the LegalFooter links don't 404 and
 * the registration flow has working acceptance targets.
 */
export function LegalDocStub({
  title,
  effectiveDate,
  intro,
  children,
}: {
  title: string
  effectiveDate: string
  intro: string
  children: ReactNode
}) {
  return (
    <div className="relative min-h-dvh text-foreground">
      <section className="relative overflow-hidden pb-10 pt-24 sm:pb-14 sm:pt-32">
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/10 to-primary/5">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--raw-violet)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
                <path d="M14 3v6h6" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {title}
              </h1>
              <p className="mt-1 text-sm text-text-muted">
                Действует с: {effectiveDate}
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-4xl px-5 pb-20 sm:px-8">
        <p className="mb-6 text-sm leading-relaxed text-text-secondary">{intro}</p>
        <div className="space-y-6 text-sm leading-relaxed text-text-secondary">
          {children}
        </div>

        <div className="mt-12 rounded-2xl border border-border-rest bg-surface-base p-5 text-xs text-text-muted">
          Документ актуализируется по мере развития сервиса. О существенных
          изменениях пользователи уведомляются не менее чем за 30 дней до
          вступления в силу — через приложение и email.{' '}
          <Link href="/legal" className="font-medium text-primary hover:underline">
            Все документы →
          </Link>
        </div>
      </main>
    </div>
  )
}
