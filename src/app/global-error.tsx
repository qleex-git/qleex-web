'use client'

/**
 * Root-level Next.js error boundary — renders when the app router itself
 * is broken, so we can't trust globals.css or any provider stack. Inline
 * styles are mandatory here (token-enforcement test exempts this file).
 *
 * Brand colours come from `@qleex/email-components/tokens` — the same
 * shared package the backend email templates consume (ADR 0012 Phase 5).
 * This keeps the error-page brand surface in sync with the rest of the
 * design system without depending on the qleex-web CSS variable plumbing
 * (`var(--q-*)`) that is presumed broken when this component renders.
 */
import { colors } from '@qleex/email-components/tokens'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="ru">
      <head>
        {/* global-error renders its OWN <html>, outside the theme provider — the
            next-themes `.dark` class never lands here, so without this a dark-mode
            user gets a full-screen white crash page. Inline styles beat a
            stylesheet, hence the !important overrides scoped to .qgerr-* below. */}
        <style dangerouslySetInnerHTML={{ __html:
          '@media (prefers-color-scheme: dark){'
          + 'body.qgerr{background:#16131C !important}'
          + '.qgerr-icon{background:#2A1518 !important}'
          + '.qgerr-title{color:#F1ECF9 !important}'
          + '.qgerr-sub{color:#C6BCDA !important}'
          + '.qgerr-digest{background:#201B2A !important;color:#9E93B6 !important}'
          + '.qgerr-ghost{border-color:#372F54 !important;color:#C6BCDA !important}'
          + '}'
        }} />
      </head>
      <body className="qgerr" style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif', background: colors.warmWhite }}>
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          minHeight: '100dvh', padding: '24px', textAlign: 'center', gap: '8px',
        }}>
          {/* Icon — keeps inline danger-red hexes (no brand-token equivalent;
              red icon is intentionally distinct from brand violet/gold). */}
          <div className="qgerr-icon" style={{
            width: 80, height: 80, borderRadius: 24, background: '#FEF2F2',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 8,
          }}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
              <path d="M12 9v4" /><path d="M12 17h.01" />
            </svg>
          </div>

          <h1 className="qgerr-title" style={{ fontSize: 22, fontWeight: 700, color: colors.dark, margin: '0 0 4px', fontFamily: "Georgia, 'Times New Roman', serif" }}>
            Что-то пошло не так
          </h1>
          <p className="qgerr-sub" style={{ fontSize: 14, color: colors.textSecondary, maxWidth: 320, lineHeight: 1.6, margin: 0 }}>
            Критическая ошибка приложения. Попробуйте обновить страницу
          </p>

          {error.digest && (
            <p className="qgerr-digest" style={{ fontSize: 11, color: '#8B7FA8', fontFamily: 'monospace', background: colors.surfaceAccent, padding: '4px 10px', borderRadius: 8, marginTop: 8 }}>
              {error.digest}
            </p>
          )}

          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button
              onClick={reset}
              style={{
                padding: '10px 24px', borderRadius: 12, border: 'none', cursor: 'pointer',
                background: colors.violet, color: '#fff', fontSize: 14, fontWeight: 600,
                boxShadow: '0 2px 12px rgba(124,58,237,0.25)',
              }}
            >
              Попробовать снова
            </button>
            {/* Intentional full reload: global-error renders when the app
                router is broken, so Link cannot be trusted. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              className="qgerr-ghost"
              style={{
                padding: '10px 24px', borderRadius: 12, border: '1px solid #E8DEFF', cursor: 'pointer',
                background: 'transparent', color: colors.textSecondary, fontSize: 14, fontWeight: 500,
                textDecoration: 'none', display: 'inline-flex', alignItems: 'center',
              }}
            >
              На главную
            </a>
          </div>
        </div>
      </body>
    </html>
  )
}
