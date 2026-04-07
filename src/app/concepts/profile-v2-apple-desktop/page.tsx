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
  'linear-gradient(135deg, #7C3AED, #D4AF37)',
  'linear-gradient(135deg, #6366F1, #A78BFA)',
  'linear-gradient(135deg, #F59E0B, #EC4899)',
]

const SERVICES = [
  { title: 'Маникюр классический', price: '1 500 ₽' },
  { title: 'Педикюр', price: '2 000 ₽' },
  { title: 'Наращивание ногтей', price: '3 500 ₽' },
  { title: 'Покрытие гель-лак', price: '1 000 ₽' },
  { title: 'Дизайн ногтей', price: '500 ₽' },
]

const BARS = [
  { stars: 5, count: 20, pct: 83 }, { stars: 4, count: 3, pct: 12 },
  { stars: 3, count: 1, pct: 4 }, { stars: 2, count: 0, pct: 0 }, { stars: 1, count: 0, pct: 0 },
]

export default function AppleDesktopPage() {
  return (
    <div style={{ background: T.bg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Nav */}
      <div style={{ padding: '16px 0', borderBottom: `1px solid ${T.border}`, background: T.white }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 48px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <button style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: T.dark }}>←</button>
          <span style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700, color: T.violet }}>Qleex</span>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 48px' }}>

        {/* ═══ HERO — Name left, Avatar right, massive whitespace ═══ */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '80px 0 60px' }}>
          <div>
            <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 64, fontWeight: 700, lineHeight: 1.05, color: T.dark, margin: 0 }}>
              Елена<br />Смирнова
            </h1>
            <p style={{ fontSize: 18, color: T.violet, fontWeight: 600, margin: '12px 0 0' }}>Мастер маникюра</p>
            <p style={{ fontSize: 15, color: T.muted, margin: '8px 0 0' }}>★ 4.8 · 24 отзыва · Екатеринбург · <span style={{ color: T.success }}>Онлайн</span></p>
            <div style={{ marginTop: 32, display: 'flex', gap: 12 }}>
              <button style={{ padding: '16px 48px', background: T.violet, color: '#fff', border: 'none', borderRadius: 16, fontSize: 16, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 24px rgba(124,58,237,0.3)' }}>
                Записаться · от 1 500 ₽
              </button>
              <button style={{ width: 52, height: 52, borderRadius: 16, border: `1.5px solid ${T.border}`, background: T.white, fontSize: 20, cursor: 'pointer' }}>♡</button>
            </div>
            <p style={{ fontSize: 13, color: T.muted, marginTop: 10 }}>🛡 Бесплатная отмена за 24 ч</p>
          </div>
          <div style={{ width: 200, height: 200, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, flexShrink: 0, boxShadow: '0 12px 48px rgba(124,58,237,0.2)' }} />
        </div>

        {/* ═══ PORTFOLIO STRIP ═══ */}
        <div style={{ paddingBottom: 64 }}>
          <p style={{ fontSize: 14, fontWeight: 600, color: T.muted, marginBottom: 16, letterSpacing: '0.03em' }}>ПРИМЕРЫ РАБОТ</p>
          <div style={{ display: 'flex', gap: 16, overflowX: 'auto', scrollbarWidth: 'none' }}>
            {PHOTOS.map((bg, i) => (
              <div key={i} style={{ flexShrink: 0, width: 240, aspectRatio: '3/4', background: bg, borderRadius: 20, cursor: 'pointer' }} />
            ))}
          </div>
        </div>

        {/* ═══ ABOUT + STATS ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64, paddingBottom: 64 }}>
          <div>
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>О мастере</h2>
            <p style={{ fontSize: 16, lineHeight: 1.8, color: T.dark, margin: 0 }}>
              Делаю красивые ногти уже 5 лет. Специализируюсь на сложных дизайнах, наращивании и аппаратном маникюре. Использую только премиальные материалы от CND, OPI и Luxio. Постоянно обучаюсь у лучших мастеров России и Европы.
            </p>
            <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
              <a href="#" style={{ padding: '6px 14px', borderRadius: 10, border: `1px solid ${T.border}`, fontSize: 13, color: T.dark, textDecoration: 'none' }}>📷 @elena_nails</a>
              <a href="#" style={{ padding: '6px 14px', borderRadius: 10, border: `1px solid ${T.border}`, fontSize: 13, color: T.dark, textDecoration: 'none' }}>🎵 @elena_nails</a>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16 }}>
            {[
              { emoji: '🕐', value: '~15 мин', label: 'ответ' },
              { emoji: '👥', value: '127', label: 'визитов' },
              { emoji: '📅', value: '2 года', label: 'стаж' },
            ].map(s => (
              <div key={s.label} style={{ flex: 1, background: T.light, borderRadius: 20, padding: 24, textAlign: 'center' }}>
                <div style={{ fontSize: 28 }}>{s.emoji}</div>
                <p style={{ fontSize: 24, fontWeight: 700, color: T.dark, margin: '8px 0 4px' }}>{s.value}</p>
                <p style={{ fontSize: 13, color: T.muted, margin: 0 }}>{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ═══ SERVICES ═══ */}
        <div style={{ paddingBottom: 64, maxWidth: 700 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 600, color: T.dark, margin: '0 0 20px' }}>Услуги</h2>
          {SERVICES.map(s => (
            <div key={s.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 0', borderBottom: `1px solid ${T.border}` }}>
              <span style={{ fontSize: 16, color: T.dark }}>{s.title}</span>
              <span style={{ fontSize: 17, fontWeight: 600, color: T.violet }}>{s.price}</span>
            </div>
          ))}
        </div>

        {/* ═══ REVIEWS ═══ */}
        <div style={{ paddingBottom: 64 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 600, color: T.dark, margin: '0 0 24px' }}>Что говорят клиенты</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 48 }}>
            <div>
              <p style={{ fontSize: 64, fontWeight: 700, color: T.dark, margin: 0, lineHeight: 1 }}>4.8</p>
              <div style={{ color: T.gold, fontSize: 18, marginTop: 4 }}>★★★★★</div>
              <p style={{ fontSize: 14, color: T.muted, marginTop: 4 }}>24 отзыва</p>
            </div>
            <div>
              <div style={{ maxWidth: 400, marginBottom: 24 }}>
                {BARS.map(b => (
                  <div key={b.stars} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: T.muted, width: 16 }}>{b.stars}</span>
                    <div style={{ flex: 1, height: 8, background: T.border, borderRadius: 4, overflow: 'hidden' }}>
                      <div style={{ width: `${b.pct}%`, height: '100%', background: T.violet, borderRadius: 4 }} />
                    </div>
                    <span style={{ fontSize: 13, color: T.muted, width: 24, textAlign: 'right' }}>{b.count}</span>
                  </div>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {[
                  { text: 'Очень довольна результатом! Маникюр держится уже 3 недели, дизайн прекрасный.', name: 'Мария К.' },
                  { text: 'Лучший мастер в городе. Всегда аккуратно и красиво, приятная атмосфера.', name: 'Анна П.' },
                ].map(r => (
                  <p key={r.name} style={{ fontSize: 15, lineHeight: 1.7, color: T.dark, fontStyle: 'italic', margin: 0 }}>
                    "{r.text}" <span style={{ fontStyle: 'normal', color: T.muted, fontSize: 13 }}>— {r.name}</span>
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Similar */}
        <div style={{ paddingBottom: 60, borderTop: `1px solid ${T.border}`, paddingTop: 48 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 24, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>Вам может понравиться</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            {['Анна К.', 'Дарья М.', 'Ирина С.', 'Марина Л.'].map(n => (
              <div key={n} style={{ textAlign: 'center', cursor: 'pointer' }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, margin: '0 auto 10px' }} />
                <p style={{ fontSize: 15, fontWeight: 600, color: T.dark, margin: 0 }}>{n}</p>
                <p style={{ fontSize: 13, color: T.gold, margin: '2px 0 0' }}>★ 4.7</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
