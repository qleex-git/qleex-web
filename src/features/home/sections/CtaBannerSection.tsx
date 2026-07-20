'use client'

import Link from 'next/link'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { useHostContext } from '@/hooks/useHostContext'

export function CtaBannerSection() {
  const hostCtx = useHostContext()
  // Acquisition banner belongs only on the public client home. Show on
  // client/dev (mirrors layout's showClientChrome) — NOT on master/admin/
  // support: the "Узнать больше" link points to the client-host /business, a
  // cross-context path that 404s on staff hosts.
  const showMasterCta = hostCtx === 'client' || hostCtx === 'dev'

  return (
    <>
      {showMasterCta && (
        <section
          className="py-16 text-center sm:py-24"
          style={{
            background: `
              radial-gradient(ellipse 70% 60% at 20% 60%, rgba(var(--raw-violet-rgb), 0.12) 0%, transparent 60%),
              radial-gradient(ellipse 50% 50% at 80% 60%, rgba(var(--raw-gold-rgb), 0.08) 0%, transparent 50%),
              linear-gradient(180deg, var(--q-surface-base) 0%, var(--wash-tint) 15%, var(--wash-1) 35%, var(--wash-3) 65%, var(--wash-4) 85%, var(--q-surface-base) 100%)
            `,
          }}
        >
          <div className="mx-auto max-w-2xl px-5 sm:px-8">
            <h2
              className="font-display text-2xl font-semibold text-foreground sm:text-3xl lg:text-4xl"
            >
              Вы мастер?
            </h2>
            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-text-secondary sm:text-base">
              Создайте профиль и получайте записи от клиентов
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
              {/* Both CTAs send the user to the master subdomain — that's where
                  master onboarding lives. CrossDomainLink resolves the right
                  host (master.localhost in dev / master.qleex.com in prod) via
                  useCrossDomainLink, and emits an <a> when the protocol/host
                  actually changes (force-anchor would not let Next prefetch). */}
              <CrossDomainLink
                targetCtx="master"
                path="/auth"
                className="rounded-full bg-foreground px-8 py-3.5 text-sm font-bold text-background transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
              >
                Войти как мастер
              </CrossDomainLink>
              {/* Публичный индексируемый лендинг для мастеров (тот же клиентский
                  хост) — crawlable внутренняя ссылка. «Войти как мастер» выше
                  по-прежнему ведёт прямо в кабинет (master /auth). */}
              <Link
                href="/business"
                className="rounded-full border border-border-rest bg-card px-8 py-3.5 text-sm font-bold text-foreground transition-colors hover:border-border-focus hover:bg-surface-tinted"
              >
                Узнать больше
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  )
}
