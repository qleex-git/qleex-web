/* eslint-disable */
'use client'

import { useState } from 'react'

const T = {
  violet: '#7C3AED', gold: '#D4AF37', bg: '#FAFAF8', dark: '#1A1625',
  muted: '#6B5F85', light: '#F5F0FF', border: '#E8DEFF', white: '#FFFFFF',
  success: '#059669',
}

const GRID = Array.from({ length: 12 }, (_, i) => {
  const colors = ['#7C3AED', '#C084FC', '#D4AF37', '#F59E0B', '#EC4899', '#F472B6', '#6366F1', '#A78BFA', '#8B5CF6', '#7C3AED', '#D4AF37', '#EC4899']
  return `linear-gradient(135deg, ${colors[i]} 0%, ${colors[(i + 3) % 12]}80 100%)`
})

const SERVICES = [
  { title: 'Маникюр классический', duration: '60 мин', price: '1 500 ₽' },
  { title: 'Педикюр', duration: '90 мин', price: '2 000 ₽' },
  { title: 'Наращивание ногтей', duration: '120 мин', price: '3 500 ₽' },
  { title: 'Покрытие гель-лак', duration: '45 мин', price: '1 000 ₽' },
  { title: 'Дизайн ногтей', duration: '30 мин', price: '500 ₽' },
]

export default function InstagramDesktopPage() {
  const [tab, setTab] = useState<'portfolio' | 'services' | 'reviews'>('portfolio')

  return (
    <div style={{ background: T.bg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Header */}
      <div style={{ borderBottom: `1px solid ${T.border}`, background: T.white }}>
        <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700, color: T.violet }}>Qleex</span>
          <button style={{ background: T.violet, color: '#fff', border: 'none', borderRadius: 10, padding: '8px 20px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Войти</button>
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '40px 32px' }}>
        {/* ═══ PROFILE HEADER — Instagram style ═══ */}
        <div style={{ display: 'flex', gap: 48, alignItems: 'center' }}>
          {/* Avatar */}
          <div style={{ width: 150, height: 150, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, flexShrink: 0, boxShadow: '0 8px 32px rgba(124,58,237,0.2)' }} />

          <div style={{ flex: 1 }}>
            {/* Name + Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
              <h1 style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 700, color: T.dark, margin: 0 }}>Елена Смирнова</h1>
              <button style={{ padding: '8px 24px', background: T.violet, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>Записаться</button>
              <button style={{ padding: '8px 24px', border: `1.5px solid ${T.border}`, borderRadius: 10, background: T.white, fontSize: 14, fontWeight: 600, cursor: 'pointer', color: T.dark }}>Написать</button>
              <button style={{ width: 36, height: 36, borderRadius: 10, border: `1.5px solid ${T.border}`, background: T.white, fontSize: 16, cursor: 'pointer' }}>♡</button>
            </div>

            {/* Stats bar */}
            <div style={{ display: 'flex', gap: 32, marginBottom: 14 }}>
              {[
                { value: '127', label: 'визитов' },
                { value: '24', label: 'отзыва' },
                { value: '4.8', label: 'рейтинг' },
                { value: '2 г', label: 'на Qleex' },
              ].map(s => (
                <span key={s.label} style={{ fontSize: 15, color: T.dark }}>
                  <strong>{s.value}</strong> <span style={{ color: T.muted }}>{s.label}</span>
                </span>
              ))}
            </div>

            {/* Bio */}
            <p style={{ fontSize: 14, fontWeight: 600, color: T.dark, margin: '0 0 4px' }}>Мастер маникюра</p>
            <p style={{ fontSize: 14, color: T.dark, margin: '0 0 4px', lineHeight: 1.5 }}>
              Делаю красивые ногти уже 5 лет. Специализируюсь на сложных дизайнах и наращивании 💅
            </p>
            <p style={{ fontSize: 13, color: T.muted, margin: 0 }}>📍 ул. Малышева 51, Екатеринбург · <span style={{ color: T.success }}>● Онлайн</span></p>
          </div>
        </div>

        {/* ═══ TABS ═══ */}
        <div style={{ borderTop: `1px solid ${T.border}`, marginTop: 32, display: 'flex', justifyContent: 'center', gap: 48 }}>
          {(['portfolio', 'services', 'reviews'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              style={{
                background: 'none', border: 'none', borderTop: tab === t ? `2px solid ${T.dark}` : '2px solid transparent',
                padding: '16px 8px', fontSize: 13, fontWeight: 600, letterSpacing: '0.05em',
                color: tab === t ? T.dark : T.muted, cursor: 'pointer', textTransform: 'uppercase',
              }}
            >
              {t === 'portfolio' ? '📷 Портфолио' : t === 'services' ? '✂️ Услуги' : '⭐ Отзывы'}
            </button>
          ))}
        </div>

        {/* ═══ TAB CONTENT ═══ */}
        <div style={{ marginTop: 4 }}>
          {tab === 'portfolio' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
              {GRID.map((bg, i) => (
                <div key={i} style={{ aspectRatio: '1/1', background: bg, cursor: 'pointer', position: 'relative' }}>
                  {i === 11 && (
                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 20, fontWeight: 700 }}>+8</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'services' && (
            <div style={{ maxWidth: 600, margin: '0 auto', paddingTop: 8 }}>
              {SERVICES.map(s => (
                <div key={s.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 0', borderBottom: `1px solid ${T.border}` }}>
                  <div>
                    <p style={{ fontSize: 15, fontWeight: 600, color: T.dark, margin: 0 }}>{s.title}</p>
                    <p style={{ fontSize: 13, color: T.muted, margin: '2px 0 0' }}>{s.duration}</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <span style={{ fontSize: 16, fontWeight: 700, color: T.violet }}>{s.price}</span>
                    <button style={{ padding: '8px 20px', background: T.violet, color: '#fff', borderRadius: 10, border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Записаться</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'reviews' && (
            <div style={{ maxWidth: 700, margin: '0 auto', paddingTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
                <span style={{ fontSize: 48, fontWeight: 700, color: T.dark }}>4.8</span>
                <div style={{ color: T.gold, fontSize: 20 }}>★★★★★</div>
                <span style={{ fontSize: 14, color: T.muted }}>24 отзыва</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {[
                  { name: 'Мария К.', text: 'Потрясающая работа! Маникюр держится 3 недели.', stars: 5 },
                  { name: 'Анна П.', text: 'Очень аккуратно и уютно, приду ещё!', stars: 5 },
                  { name: 'Ольга С.', text: 'Хороший мастер, записалась повторно.', stars: 4 },
                  { name: 'Дарья В.', text: 'Рекомендую всем! Идеальный результат.', stars: 5 },
                ].map(r => (
                  <div key={r.name} style={{ background: T.white, borderRadius: 16, padding: 20, border: `1px solid ${T.border}` }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: T.light }} />
                      <div>
                        <p style={{ fontSize: 14, fontWeight: 600, color: T.dark, margin: 0 }}>{r.name}</p>
                        <div style={{ color: T.gold, fontSize: 11 }}>{'★'.repeat(r.stars)}</div>
                      </div>
                    </div>
                    <p style={{ fontSize: 14, lineHeight: 1.5, color: T.dark, margin: 0 }}>{r.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={{ height: 60 }} />
      </div>
    </div>
  )
}
