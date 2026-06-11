import { ImageResponse } from 'next/og'

// Дефолтная OG-картинка сайта (1200×630). File-based convention App Router:
// Next подставляет её как og:image / twitter:image для всех маршрутов без
// собственной картинки (профили мастеров переопределяют своей). Генерится один
// раз и кешируется — рантайм-стоимость амортизируется.
export const alt = 'Qleex — запись к бьюти-мастерам'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          padding: '90px',
          background: 'linear-gradient(135deg, #2E1065 0%, #6D28D9 55%, #A855F7 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 120, fontWeight: 700, letterSpacing: -2 }}>Qleex</div>
        <div style={{ marginTop: 16, fontSize: 46, fontWeight: 500, opacity: 0.95 }}>
          Онлайн-запись к бьюти-мастерам
        </div>
        <div style={{ marginTop: 36, fontSize: 30, opacity: 0.85 }}>
          Маникюр · Причёски · Макияж · Брови · Косметология
        </div>
      </div>
    ),
    size,
  )
}
