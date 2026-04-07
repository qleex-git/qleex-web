/* eslint-disable */
'use client'

import { useState } from 'react'

const T = {
  violet: '#7C3AED', gold: '#D4AF37', bg: '#FAFAF8', dark: '#1A1625',
  muted: '#6B5F85', light: '#F5F0FF', border: '#E8DEFF', white: '#FFFFFF',
  success: '#059669',
}

const PHOTOS = [
  'linear-gradient(135deg, #7C3AED, #C084FC)',
  'linear-gradient(135deg, #D4AF37, #F59E0B)',
  'linear-gradient(135deg, #EC4899, #F472B6)',
  'linear-gradient(135deg, #6366F1, #A78BFA)',
  'linear-gradient(135deg, #7C3AED, #D4AF37)',
]

const DAYS_H = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const APR = [
  [0,0,1,2,3,4,5],[6,7,8,9,10,11,12],[13,14,15,16,17,18,19],
  [20,21,22,23,24,25,26],[27,28,29,30,0,0,0],
]

const BARS = [
  { s: 5, c: 20, p: 83 }, { s: 4, c: 3, p: 12 }, { s: 3, c: 1, p: 4 },
  { s: 2, c: 0, p: 0 }, { s: 1, c: 0, p: 0 },
]

export default function AirbnbDesktopPage() {
  const [selDay, setSelDay] = useState<number | null>(null)

  return (
    <div style={{ background: T.bg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Nav */}
      <div style={{ borderBottom: `1px solid ${T.border}`, background: T.white, padding: '12px 0' }}>
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '0 40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: T.dark }}>←</button>
            <span style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700, color: T.violet }}>Qleex</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button style={{ background: 'none', border: `1px solid ${T.border}`, borderRadius: 10, padding: '8px 16px', fontSize: 13, cursor: 'pointer' }}>↗ Поделиться</button>
            <button style={{ background: 'none', border: `1px solid ${T.border}`, borderRadius: 10, padding: '8px 16px', fontSize: 13, cursor: 'pointer' }}>♡ Сохранить</button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 40px' }}>
        {/* ═══ PHOTO GRID — 1 large + 4 small ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '240px 240px', gap: 8, borderRadius: 20, overflow: 'hidden' }}>
          <div style={{ gridRow: '1 / 3', background: PHOTOS[0], position: 'relative', cursor: 'pointer' }}>
            <button style={{ position: 'absolute', bottom: 16, right: 16, background: T.white, border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Показать все (20)</button>
          </div>
          {PHOTOS.slice(1, 5).map((bg, i) => (
            <div key={i} style={{ background: bg, cursor: 'pointer' }} />
          ))}
        </div>

        {/* ═══ TITLE ═══ */}
        <div style={{ marginTop: 32 }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 32, fontWeight: 700, color: T.dark, margin: 0 }}>Елена Смирнова</h1>
          <p style={{ fontSize: 16, color: T.muted, margin: '6px 0 0' }}>Мастер маникюра · Екатеринбург · <span style={{ color: T.success }}>● Онлайн</span></p>
        </div>

        {/* ═══ TWO COLUMN ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: 48, marginTop: 32 }}>
          {/* LEFT */}
          <div>
            {/* Host card */}
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', paddingBottom: 24, borderBottom: `1px solid ${T.border}` }}>
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, flexShrink: 0 }} />
              <div>
                <p style={{ fontSize: 16, fontWeight: 700, color: T.dark, margin: 0 }}>Принимает Елена</p>
                <p style={{ fontSize: 14, color: T.muted, margin: '2px 0 0' }}>★ 4.8 · 127 визитов · На Qleex 2 года</p>
                <span style={{ display: 'inline-block', marginTop: 4, fontSize: 12, color: T.success, fontWeight: 600, background: '#ECFDF5', padding: '2px 8px', borderRadius: 8 }}>✓ Телефон подтверждён</span>
              </div>
            </div>

            {/* What master offers */}
            <div style={{ paddingTop: 24, paddingBottom: 24, borderBottom: `1px solid ${T.border}` }}>
              <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>Что предлагает мастер</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  { e: '🎨', t: 'Маникюр', p: 'от 1 500 ₽', d: '60 мин' },
                  { e: '💅', t: 'Педикюр', p: 'от 2 000 ₽', d: '90 мин' },
                  { e: '✨', t: 'Наращивание', p: 'от 3 500 ₽', d: '120 мин' },
                  { e: '💎', t: 'Гель-лак', p: 'от 1 000 ₽', d: '45 мин' },
                ].map(s => (
                  <div key={s.t} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '14px 16px', borderRadius: 12, border: `1px solid ${T.border}` }}>
                    <span style={{ fontSize: 24 }}>{s.e}</span>
                    <div>
                      <p style={{ fontSize: 15, fontWeight: 600, color: T.dark, margin: 0 }}>{s.t}</p>
                      <p style={{ fontSize: 13, color: T.muted, margin: 0 }}>{s.p} · {s.d}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bio */}
            <div style={{ paddingTop: 24, paddingBottom: 24, borderBottom: `1px solid ${T.border}` }}>
              <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 600, color: T.dark, margin: '0 0 12px' }}>О мастере</h2>
              <p style={{ fontSize: 15, lineHeight: 1.7, color: T.dark, margin: 0 }}>
                Делаю красивые ногти уже 5 лет. Специализируюсь на сложных дизайнах, наращивании и аппаратном маникюре. Использую только премиальные материалы от CND, OPI и Luxio.
              </p>
            </div>

            {/* Reviews */}
            <div style={{ paddingTop: 24, paddingBottom: 24, borderBottom: `1px solid ${T.border}` }}>
              <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>Отзывы</h2>
              <div style={{ display: 'flex', gap: 32, marginBottom: 20 }}>
                <div>
                  <p style={{ fontSize: 48, fontWeight: 700, color: T.dark, margin: 0, lineHeight: 1 }}>4.8</p>
                  <div style={{ color: T.gold, fontSize: 16, marginTop: 4 }}>★★★★★</div>
                </div>
                <div style={{ flex: 1, maxWidth: 300 }}>
                  {BARS.map(b => (
                    <div key={b.s} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 12, color: T.muted, width: 20 }}>{b.s}★</span>
                      <div style={{ flex: 1, height: 8, background: T.border, borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ width: `${b.p}%`, height: '100%', background: T.violet, borderRadius: 4 }} />
                      </div>
                      <span style={{ fontSize: 12, color: T.muted, width: 24, textAlign: 'right' }}>{b.c}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {[
                  { n: 'Мария К.', d: 'Март 2026', t: 'Очень довольна! Маникюр держится 3 недели.' },
                  { n: 'Анна П.', d: 'Февраль 2026', t: 'Лучший мастер, всегда идеальный результат.' },
                ].map(r => (
                  <div key={r.n} style={{ padding: 16, borderRadius: 12, border: `1px solid ${T.border}` }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                      <div style={{ width: 32, height: 32, borderRadius: '50%', background: T.light }} />
                      <div>
                        <p style={{ fontSize: 13, fontWeight: 600, color: T.dark, margin: 0 }}>{r.n}</p>
                        <p style={{ fontSize: 11, color: T.muted, margin: 0 }}>{r.d}</p>
                      </div>
                    </div>
                    <p style={{ fontSize: 14, lineHeight: 1.5, color: T.dark, margin: 0 }}>{r.t}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Location */}
            <div style={{ paddingTop: 24 }}>
              <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 600, color: T.dark, margin: '0 0 10px' }}>Где принимает</h2>
              <p style={{ fontSize: 15, color: T.dark, margin: '0 0 12px' }}>📍 ул. Малышева 51, Екатеринбург</p>
              <div style={{ height: 200, borderRadius: 16, background: '#E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9CA3AF', fontSize: 14 }}>Карта</div>
            </div>
          </div>

          {/* RIGHT — Sticky booking + calendar */}
          <div>
            <div style={{ position: 'sticky', top: 24 }}>
              <div style={{ background: T.white, borderRadius: 20, padding: 24, border: `1px solid ${T.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.06)' }}>
                <p style={{ fontSize: 13, color: T.muted, margin: '0 0 4px' }}>от</p>
                <p style={{ fontSize: 28, fontWeight: 700, color: T.dark, margin: '0 0 20px' }}>1 000 ₽</p>

                {/* Calendar */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <button style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', color: T.muted }}>‹</button>
                    <span style={{ fontSize: 14, fontWeight: 700, color: T.dark }}>Апрель 2026</span>
                    <button style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', color: T.muted }}>›</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, textAlign: 'center' }}>
                    {DAYS_H.map(d => (
                      <span key={d} style={{ fontSize: 11, color: T.muted, fontWeight: 600, padding: '4px 0' }}>{d}</span>
                    ))}
                    {APR.flat().map((day, i) => {
                      if (day === 0) return <span key={`e${i}`} />
                      const sel = day === selDay
                      const today = day === 1
                      return (
                        <button key={i} onClick={() => setSelDay(day)} style={{
                          width: 36, height: 36, borderRadius: '50%', border: 'none', cursor: 'pointer', margin: '0 auto',
                          background: sel ? T.violet : today ? T.light : 'transparent',
                          color: sel ? '#fff' : today ? T.violet : T.dark,
                          fontWeight: sel || today ? 700 : 400, fontSize: 13,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>{day}</button>
                      )
                    })}
                  </div>
                </div>

                <button style={{ width: '100%', padding: '14px 0', background: T.violet, color: '#fff', border: 'none', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 16px rgba(124,58,237,0.25)' }}>
                  {selDay ? `Записаться на ${selDay} апреля` : 'Выберите дату'}
                </button>
                <p style={{ textAlign: 'center', fontSize: 12, color: T.muted, marginTop: 8 }}>🛡 Бесплатная отмена за 24 ч</p>
              </div>
            </div>
          </div>
        </div>

        <div style={{ height: 60 }} />
      </div>
    </div>
  )
}
