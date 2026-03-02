'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html>
      <body>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', gap: '12px', textAlign: 'center', padding: '16px' }}>
          <p style={{ color: '#666' }}>Что-то пошло не так</p>
          {error.digest && (
            <p style={{ color: '#999', fontSize: '12px', fontFamily: 'monospace' }}>Код: {error.digest}</p>
          )}
          <button
            onClick={reset}
            style={{ padding: '8px 16px', border: '1px solid #ddd', borderRadius: '8px', cursor: 'pointer', background: 'white' }}
          >
            Попробовать снова
          </button>
        </div>
      </body>
    </html>
  )
}
