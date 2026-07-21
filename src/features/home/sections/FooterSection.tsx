'use client'

import Link from 'next/link'
import { CrossDomainLink } from '@/components/shared/CrossDomainLink'
import { GradientText } from '@/components/shared/GradientText'
import { LegalFooter } from '@/components/legal/LegalFooter'


export function FooterSection() {
  return (
    <footer className="border-t border-border-rest bg-surface-footer">
      {/* Main footer content */}
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr] lg:gap-10">
          {/* Brand column */}
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <GradientText className="text-3xl font-semibold">
              Qleex
            </GradientText>
            <p className="mt-3 max-w-[220px] text-sm leading-relaxed text-text-secondary">
              Платформа для записи к лучшим бьюти-мастерам. Быстро, удобно, без звонков.
            </p>

            {/* Download app button */}
            <span className="mt-5 inline-flex cursor-default items-center gap-3 whitespace-nowrap rounded-full border border-border-interactive bg-surface-base px-5 py-2.5 text-sm font-medium text-text-placeholder">
              Скоро будет доступно
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
              </svg>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M3.18 2.04c-.2.21-.32.52-.32.92v18.08c0 .4.12.71.32.92l.05.05L13.8 12.44v-.1-.1L3.23 2l-.05.04zM17.3 16l-3.5-3.56v-.1-.1L17.3 8.7l.08.04 4.15 2.36c1.18.67 1.18 1.78 0 2.45l-4.15 2.36-.08.05v.04zM17.38 15.96L13.8 12.34 3.68 22.46c.39.41 1.04.46 1.78.05l11.92-6.55zM17.38 8.74L5.46 2.19c-.74-.41-1.39-.36-1.78.05L13.8 12.34l3.58-3.6z"/>
              </svg>
            </span>
          </div>

          {/* Клиентам */}
          <div>
            <h4 className="mb-4 text-sm font-bold text-foreground">Клиентам</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'Найти мастера', href: '/masters' },
                { label: 'Услуги', href: '/categories' },
                { label: 'Города', href: '/cities' },
                { label: 'Салоны', href: '/salons' },
                // «Отзывы» → /reviews is deliberately NOT listed (product decision
                // 2026-07-21): the public review wall is built and still routable, but it
                // stays unpromoted until review volume is sufficient. Do NOT "fix" this by
                // re-adding the link on its own — re-link it here and in CLIENT_NAV_ANON
                // (src/lib/routes.ts) together with the flag flip.
                { label: 'Помощь', href: '/help' },
              ].map(link => (
                <li key={link.label}>
                  <Link href={link.href} className="text-sm text-text-secondary transition-colors hover:text-primary">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Мастерам */}
          <div>
            <h4 className="mb-4 text-sm font-bold text-foreground">Мастерам</h4>
            <ul className="space-y-2.5">
              <li>
                {/* Public crawlable landing — how it works + how to register.
                    Both "learn" and "join" route through the explainer so a
                    prospective master never lands on a bare /auth form. */}
                <Link href="/business" className="text-sm text-text-secondary transition-colors hover:text-primary">
                  Как стать мастером
                </Link>
              </li>
              <li>
                <CrossDomainLink targetCtx="master" path="/dashboard" className="text-sm text-text-secondary transition-colors hover:text-primary">
                  Кабинет мастера
                </CrossDomainLink>
              </li>
              <li>
                <CrossDomainLink targetCtx="master" path="/help" className="text-sm text-text-secondary transition-colors hover:text-primary">
                  Помощь
                </CrossDomainLink>
              </li>
            </ul>
          </div>

          {/* О компании */}
          <div>
            <h4 className="mb-4 text-sm font-bold text-foreground">О компании</h4>
            <ul className="space-y-2.5">
              {[
                { label: 'О нас', href: '/about' },
                { label: 'Справочный центр', href: '/help-center' },
              ].map(link => (
                <li key={link.label}>
                  <Link href={link.href} className="text-sm text-text-secondary transition-colors hover:text-primary">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Контакты */}
          <div>
            <h4 className="mb-4 text-sm font-bold text-foreground">Контакты</h4>
            <ul className="space-y-2.5">
              <li className="flex items-center gap-2 text-primary">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
                  <rect x="1.5" y="3" width="11" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
                  <path d="M1.5 4.5L7 8l5.5-3.5" stroke="currentColor" strokeWidth="1.2" />
                </svg>
                <a href="mailto:hello@qleex.com" className="text-sm text-text-secondary transition-colors hover:text-primary">hello@qleex.com</a>
              </li>
              <li className="flex items-center gap-2 text-primary">
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
                  <path d="M7 1L1.5 4v6L7 13l5.5-3V4L7 1z" stroke="currentColor" strokeWidth="1.2" />
                  <circle cx="7" cy="7" r="2" stroke="currentColor" strokeWidth="1.2" />
                </svg>
                <a href="https://t.me/QleexBot" target="_blank" rel="noopener noreferrer" className="text-sm text-text-secondary transition-colors hover:text-primary">Telegram-бот</a>
              </li>
            </ul>

            {/* Social */}
            <div className="mt-5 flex gap-3">
              {/* Telegram */}
              <a href="https://t.me/qleex_com" target="_blank" rel="noopener noreferrer" aria-label="Telegram" className="flex h-9 w-9 items-center justify-center rounded-full border border-border-interactive bg-card text-text-secondary transition-colors hover:border-border-focus hover:text-primary">
                <svg width="18" height="18" viewBox="40 60 170 140" fill="none">
                  <path d="M100 156.4l48.4 35.7c5.5 3 9.5 1.5 10.9-5.1l19.7-92.8c2-8.1-3.1-11.7-8.4-9.3L67 127.6c-7.9 3.2-7.8 7.6-1.4 9.6l29.7 9.3 68.7-43.3c3.2-2 6.2-.9 3.8 1.3L100 156.4z" fill="currentColor" />
                </svg>
              </a>
              {/* Instagram */}
              <a href="https://instagram.com/qleex.com" target="_blank" rel="noreferrer" aria-label="Instagram" className="flex h-9 w-9 items-center justify-center rounded-full border border-border-interactive bg-card text-text-secondary transition-colors hover:border-border-focus hover:text-primary">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="5"/><circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" stroke="none"/></svg>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Legal block (149-ФЗ ст.10 operator identity + full document index) */}
      <LegalFooter />

      {/* Copyright bar */}
      <div className="border-t border-border-interactive">
        <div className="mx-auto flex max-w-6xl items-center justify-center px-5 py-4 text-xs text-text-muted sm:px-8">
          <span>&copy; 2026 Qleex. Все права защищены.</span>
        </div>
      </div>
    </footer>
  )
}
