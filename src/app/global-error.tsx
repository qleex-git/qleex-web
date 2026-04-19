'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="ru">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif', background: '#FAFAF8' }}>
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          minHeight: '100vh', padding: '24px', textAlign: 'center', gap: '8px',
        }}>
          {/* Icon */}
          <div style={{
            width: 80, height: 80, borderRadius: 24, background: '#FEF2F2',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 8,
          }}>
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#F87171" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
              <path d="M12 9v4" /><path d="M12 17h.01" />
            </svg>
          </div>

          <h1 style={{ fontSize: 22, fontWeight: 700, color: '#1A1625', margin: '0 0 4px', fontFamily: "Georgia, 'Times New Roman', serif" }}>
            Что-то пошло не так
          </h1>
          <p style={{ fontSize: 14, color: '#6B5F85', maxWidth: 320, lineHeight: 1.6, margin: 0 }}>
            Критическая ошибка приложения. Попробуйте обновить страницу
          </p>

          {error.digest && (
            <p style={{ fontSize: 11, color: '#8B7FA8', fontFamily: 'monospace', background: '#F5F0FF', padding: '4px 10px', borderRadius: 8, marginTop: 8 }}>
              {error.digest}
            </p>
          )}

          <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
            <button
              onClick={reset}
              style={{
                padding: '10px 24px', borderRadius: 12, border: 'none', cursor: 'pointer',
                background: '#7C3AED', color: '#fff', fontSize: 14, fontWeight: 600,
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
              style={{
                padding: '10px 24px', borderRadius: 12, border: '1px solid #E8DEFF', cursor: 'pointer',
                background: 'transparent', color: '#6B5F85', fontSize: 14, fontWeight: 500,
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
