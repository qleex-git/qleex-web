/* eslint-disable */
'use client'

import { useState } from 'react'

const T = {
  violet: '#7C3AED', gold: '#D4AF37', bg: '#FAFAF8', dark: '#1A1625',
  muted: '#6B5F85', light: '#F5F0FF', border: '#E8DEFF', white: '#FFFFFF',
  success: '#059669',
}

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const APRIL_2026 = [
  [0,0,1,2,3,4,5],
  [6,7,8,9,10,11,12],
  [13,14,15,16,17,18,19],
  [20,21,22,23,24,25,26],
  [27,28,29,30,0,0,0],
]

const BARS = [
  { stars: 5, count: 20, pct: 83 },
  { stars: 4, count: 3, pct: 12 },
  { stars: 3, count: 1, pct: 4 },
  { stars: 2, count: 0, pct: 0 },
  { stars: 1, count: 0, pct: 0 },
]

export default function AirbnbConceptPage() {
  const [selectedDay, setSelectedDay] = useState<number | null>(null)

  return (
    <div style={{ background: T.bg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div style={{ maxWidth: 480, margin: '0 auto' }}>

        {/* ═══ PHOTO HERO ═══ */}
        <div style={{ position: 'relative', margin: '0 16px', paddingTop: 12 }}>
          <div style={{ aspectRatio: '3/2', borderRadius: 16, background: 'linear-gradient(135deg, #7C3AED 0%, #D4AF37 100%)', position: 'relative', overflow: 'hidden' }}>
            <button style={{ position: 'absolute', top: 12, left: 12, width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,0.9)', border: 'none', fontSize: 18, cursor: 'pointer', color: T.dark }}>←</button>
            <button style={{ position: 'absolute', top: 12, right: 12, width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,0.9)', border: 'none', fontSize: 16, cursor: 'pointer', color: T.dark }}>♡</button>
            <button style={{ position: 'absolute', bottom: 12, right: 12, background: 'rgba(255,255,255,0.95)', border: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 600, color: T.dark, cursor: 'pointer' }}>Показать все (20)</button>
          </div>
        </div>

        {/* ═══ TITLE ═══ */}
        <div style={{ padding: '20px 20px 0' }}>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 700, color: T.dark, margin: 0 }}>Елена Смирнова</h1>
          <p style={{ fontSize: 14, color: T.muted, margin: '4px 0 0' }}>Мастер маникюра · Екатеринбург</p>
        </div>

        {/* ═══ HOST CARD ═══ */}
        <div style={{ margin: '16px 20px 0', border: `1px solid ${T.border}`, borderRadius: 16, padding: 16, background: T.white }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, flexShrink: 0 }} />
            <div>
              <p style={{ fontSize: 15, fontWeight: 700, color: T.dark, margin: 0 }}>Елена Смирнова</p>
              <p style={{ fontSize: 13, color: T.muted, margin: '2px 0 0' }}>★ 4.8 · 127 визитов · На Qleex 2 года</p>
              <span style={{ display: 'inline-block', marginTop: 4, fontSize: 11, color: T.success, fontWeight: 600, background: '#ECFDF5', padding: '2px 8px', borderRadius: 8 }}>✓ Телефон подтверждён</span>
            </div>
          </div>
        </div>

        {/* ═══ WHAT MASTER OFFERS ═══ */}
        <div style={{ padding: '24px 20px 0' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 14px' }}>Что предлагает мастер</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { emoji: '🎨', title: 'Маникюр', price: 'от 1 500 ₽' },
              { emoji: '💅', title: 'Педикюр', price: 'от 2 000 ₽' },
              { emoji: '✨', title: 'Наращивание', price: 'от 3 500 ₽' },
              { emoji: '💎', title: 'Гель-лак', price: 'от 1 000 ₽' },
            ].map(s => (
              <div key={s.title} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 12, border: `1px solid ${T.border}`, background: T.white }}>
                <span style={{ fontSize: 22 }}>{s.emoji}</span>
                <div>
                  <p style={{ fontSize: 14, fontWeight: 600, color: T.dark, margin: 0 }}>{s.title}</p>
                  <p style={{ fontSize: 12, color: T.muted, margin: 0 }}>{s.price}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ═══ INLINE CALENDAR ═══ */}
        <div style={{ padding: '28px 20px 0' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 14px' }}>Выберите дату</h2>
          <div style={{ background: T.white, borderRadius: 16, border: `1px solid ${T.border}`, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <button style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: T.muted }}>‹</button>
              <span style={{ fontSize: 15, fontWeight: 700, color: T.dark }}>Апрель 2026</span>
              <button style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: T.muted }}>›</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, textAlign: 'center' }}>
              {DAYS.map(d => (
                <span key={d} style={{ fontSize: 11, color: T.muted, fontWeight: 600, padding: '4px 0' }}>{d}</span>
              ))}
              {APRIL_2026.flat().map((day, i) => {
                if (day === 0) return <span key={`e${i}`} />
                const isToday = day === 1
                const isPast = false
                const isSelected = day === selectedDay
                return (
                  <button
                    key={i}
                    onClick={() => setSelectedDay(day)}
                    style={{
                      width: 36, height: 36, borderRadius: '50%', border: 'none', cursor: 'pointer',
                      background: isSelected ? T.violet : isToday ? T.light : 'transparent',
                      color: isSelected ? '#fff' : isToday ? T.violet : T.dark,
                      fontWeight: isToday || isSelected ? 700 : 400,
                      fontSize: 14, margin: '0 auto',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    {day}
                  </button>
                )
              })}
            </div>
            {selectedDay && (
              <button style={{ width: '100%', marginTop: 14, padding: '12px 0', background: T.violet, color: '#fff', border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
                Смотреть слоты на {selectedDay} апреля
              </button>
            )}
          </div>
        </div>

        {/* ═══ REVIEWS ═══ */}
        <div style={{ padding: '28px 20px 0' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 14px' }}>Отзывы</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <span style={{ fontSize: 32, fontWeight: 700, color: T.dark }}>4.8</span>
            <div style={{ color: T.gold, fontSize: 18, letterSpacing: 2 }}>★★★★★</div>
          </div>
          <div style={{ marginBottom: 16 }}>
            {BARS.map(b => (
              <div key={b.stars} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 12, color: T.muted, width: 16 }}>{b.stars}★</span>
                <div style={{ flex: 1, height: 8, background: T.border, borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ width: `${b.pct}%`, height: '100%', background: T.violet, borderRadius: 4 }} />
                </div>
                <span style={{ fontSize: 12, color: T.muted, width: 20, textAlign: 'right' }}>{b.count}</span>
              </div>
            ))}
          </div>
          {[
            { name: 'Мария К.', date: 'Март 2026', text: 'Очень довольна результатом! Маникюр держится уже 3 недели.' },
            { name: 'Анна П.', date: 'Февраль 2026', text: 'Лучший мастер в городе, всегда идеальный результат и приятная атмосфера.' },
          ].map(r => (
            <div key={r.name} style={{ marginBottom: 12, padding: 14, background: T.white, borderRadius: 12, border: `1px solid ${T.border}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: T.light }} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 600, color: T.dark, margin: 0 }}>{r.name}</p>
                  <p style={{ fontSize: 11, color: T.muted, margin: 0 }}>{r.date}</p>
                </div>
              </div>
              <p style={{ fontSize: 13, lineHeight: 1.5, color: T.dark, margin: 0 }}>{r.text}</p>
            </div>
          ))}
        </div>

        {/* ═══ LOCATION ═══ */}
        <div style={{ padding: '24px 20px 0' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 10px' }}>Где принимает</h2>
          <p style={{ fontSize: 14, color: T.dark, margin: '0 0 10px' }}>📍 ул. Малышева 51, Екатеринбург</p>
          <div style={{ height: 180, borderRadius: 12, background: '#E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9CA3AF', fontSize: 14 }}>Карта</div>
        </div>

        {/* ═══ SIMILAR ═══ */}
        <div style={{ padding: '28px 0 0' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 12px', padding: '0 20px' }}>Похожие мастера</h2>
          <div style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '0 20px 20px', scrollbarWidth: 'none' }}>
            {['Анна К.', 'Дарья М.', 'Ирина С.'].map(n => (
              <div key={n} style={{ flexShrink: 0, width: 150, background: T.white, borderRadius: 16, padding: 14, textAlign: 'center', border: `1px solid ${T.border}` }}>
                <div style={{ width: 48, height: 48, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, margin: '0 auto 8px' }} />
                <p style={{ fontSize: 14, fontWeight: 600, color: T.dark, margin: 0 }}>{n}</p>
                <p style={{ fontSize: 12, color: T.gold, margin: '2px 0 0' }}>★ 4.7</p>
              </div>
            ))}
          </div>
        </div>

        <div style={{ height: 40 }} />
      </div>
    </div>
  )
}
