/* eslint-disable */
'use client'

import { useState } from 'react'

const T = {
  violet: '#7C3AED', gold: '#D4AF37', bg: '#FAFAF8', dark: '#1A1625',
  muted: '#6B5F85', light: '#F5F0FF', border: '#E8DEFF', white: '#FFFFFF',
  success: '#059669', placeholder: '#8B7FA8',
}

const SERVICES = [
  { title: 'Маникюр классический', price: '1 500 ₽' },
  { title: 'Педикюр', price: '2 000 ₽' },
  { title: 'Наращивание ногтей', price: '3 500 ₽' },
  { title: 'Покрытие гель-лак', price: '1 000 ₽' },
]

const PHOTOS = [
  'linear-gradient(135deg, #7C3AED 0%, #C084FC 100%)',
  'linear-gradient(135deg, #D4AF37 0%, #F59E0B 100%)',
  'linear-gradient(135deg, #EC4899 0%, #F472B6 100%)',
  'linear-gradient(135deg, #7C3AED 0%, #D4AF37 100%)',
  'linear-gradient(135deg, #6366F1 0%, #A78BFA 100%)',
]

const BARS = [
  { stars: 5, count: 20, pct: 83 },
  { stars: 4, count: 3, pct: 12 },
  { stars: 3, count: 1, pct: 4 },
  { stars: 2, count: 0, pct: 0 },
  { stars: 1, count: 0, pct: 0 },
]

export default function AppleConceptPage() {
  return (
    <div style={{ background: T.bg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div style={{ maxWidth: 480, margin: '0 auto', padding: '0 24px' }}>

        {/* ═══ BACK ═══ */}
        <div style={{ paddingTop: 16 }}>
          <button style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: T.dark, padding: 0 }}>←</button>
        </div>

        {/* ═══ NAME + AVATAR ═══ */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 32 }}>
          <div>
            <h1 style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 38, fontWeight: 700, lineHeight: 1.05, color: T.dark, margin: 0 }}>
              Елена<br />Смирнова
            </h1>
            <p style={{ fontSize: 15, color: T.violet, fontWeight: 600, margin: '8px 0 0' }}>Мастер маникюра</p>
            <p style={{ fontSize: 13, color: T.muted, margin: '6px 0 0' }}>★ 4.8 · 24 отзыва · Екатеринбург</p>
          </div>
          <div style={{ width: 120, height: 120, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, flexShrink: 0, boxShadow: '0 8px 24px rgba(124,58,237,0.2)' }} />
        </div>

        {/* ═══ GIANT CTA ═══ */}
        <div style={{ marginTop: 40 }}>
          <button style={{ width: '100%', height: 56, borderRadius: 28, background: T.violet, color: '#fff', border: 'none', fontSize: 16, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 20px rgba(124,58,237,0.35)' }}>
            Записаться · от 1 500 ₽
          </button>
          <p style={{ textAlign: 'center', fontSize: 12, color: T.muted, marginTop: 8 }}>Бесплатная отмена за 24 ч</p>
        </div>

        {/* ═══ PORTFOLIO STRIP ═══ */}
        <div style={{ marginTop: 48 }}>
          <p style={{ fontSize: 13, color: T.muted, fontWeight: 600, marginBottom: 12 }}>Примеры работ</p>
          <div style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollbarWidth: 'none', margin: '0 -24px', padding: '0 24px' }}>
            {PHOTOS.map((bg, i) => (
              <div key={i} style={{ flexShrink: 0, width: '65%', aspectRatio: '3/4', background: bg, borderRadius: 16 }} />
            ))}
          </div>
        </div>

        {/* ═══ ABOUT ═══ */}
        <div style={{ marginTop: 48 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 12px' }}>О мастере</h2>
          <p style={{ fontSize: 14, lineHeight: 1.7, color: T.dark, margin: 0, opacity: 0.85 }}>
            Делаю красивые ногти уже 5 лет. Специализируюсь на сложных дизайнах, наращивании и аппаратном маникюре. Использую только премиальные материалы. Постоянно обучаюсь у лучших мастеров России и Европы.
          </p>
        </div>

        {/* ═══ STATS ═══ */}
        <div style={{ display: 'flex', gap: 10, marginTop: 48 }}>
          {[
            { emoji: '🕐', value: '~15 мин', label: 'ответ' },
            { emoji: '👥', value: '127', label: 'визитов' },
            { emoji: '📅', value: '2 года', label: 'стаж' },
          ].map(s => (
            <div key={s.label} style={{ flex: 1, background: T.light, borderRadius: 16, padding: 16, textAlign: 'center' }}>
              <div style={{ fontSize: 22 }}>{s.emoji}</div>
              <p style={{ fontSize: 18, fontWeight: 700, color: T.dark, margin: '6px 0 2px' }}>{s.value}</p>
              <p style={{ fontSize: 11, color: T.muted, margin: 0 }}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* ═══ SERVICES ═══ */}
        <div style={{ marginTop: 48 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>Услуги</h2>
          {SERVICES.map((s, i) => (
            <div key={s.title} style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 0', borderBottom: i < SERVICES.length - 1 ? `1px solid ${T.border}` : 'none' }}>
              <span style={{ fontSize: 15, color: T.dark }}>{s.title}</span>
              <span style={{ fontSize: 15, fontWeight: 600, color: T.violet }}>{s.price}</span>
            </div>
          ))}
        </div>

        {/* ═══ REVIEWS ═══ */}
        <div style={{ marginTop: 48 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>Что говорят клиенты</h2>
          <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: 48, fontWeight: 700, color: T.dark, margin: 0, lineHeight: 1 }}>4.8</p>
              <div style={{ color: T.gold, fontSize: 14, marginTop: 4 }}>★★★★★</div>
            </div>
            <div style={{ flex: 1 }}>
              {BARS.map(b => (
                <div key={b.stars} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span style={{ fontSize: 11, color: T.muted, width: 14 }}>{b.stars}</span>
                  <div style={{ flex: 1, height: 6, background: T.border, borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ width: `${b.pct}%`, height: '100%', background: T.violet, borderRadius: 3 }} />
                  </div>
                  <span style={{ fontSize: 11, color: T.muted, width: 18, textAlign: 'right' }}>{b.count}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ marginTop: 16 }}>
            {[
              { text: 'Очень довольна результатом! Маникюр держится уже 3 недели, дизайн прекрасный.', name: 'Мария' },
              { text: 'Лучший мастер в городе. Всегда аккуратно и красиво.', name: 'Анна' },
            ].map(r => (
              <p key={r.name} style={{ fontSize: 13, lineHeight: 1.6, color: T.dark, fontStyle: 'italic', margin: '0 0 8px' }}>
                "{r.text}" <span style={{ fontStyle: 'normal', color: T.muted }}>— {r.name}</span>
              </p>
            ))}
          </div>
        </div>

        {/* ═══ SIMILAR ═══ */}
        <div style={{ marginTop: 48, paddingBottom: 40 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 12px' }}>Вам может понравиться</h2>
          <div style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollbarWidth: 'none', margin: '0 -24px', padding: '0 24px' }}>
            {['Анна К.', 'Дарья М.', 'Ирина С.'].map(n => (
              <div key={n} style={{ flexShrink: 0, width: 130, textAlign: 'center' }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, margin: '0 auto 8px' }} />
                <p style={{ fontSize: 14, fontWeight: 600, color: T.dark, margin: 0 }}>{n}</p>
                <p style={{ fontSize: 12, color: T.gold, margin: '2px 0 0' }}>★ 4.7</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  )
}
