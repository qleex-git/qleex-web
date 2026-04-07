/* eslint-disable */
'use client'

import { useState } from 'react'

const T = {
  violet: '#7C3AED', gold: '#D4AF37', bg: '#FAFAF8', dark: '#1A1625',
  muted: '#6B5F85', light: '#F5F0FF', border: '#E8DEFF', white: '#FFFFFF',
  success: '#059669', placeholder: '#8B7FA8',
}

const GRID_COLORS = [
  '#C084FC', '#F472B6', '#D4AF37', '#7C3AED', '#A78BFA',
  '#F59E0B', '#EC4899', '#6366F1', '#8B5CF6',
]

const SERVICES = [
  { title: 'Маникюр классический', price: '1 500 ₽' },
  { title: 'Педикюр', price: '2 000 ₽' },
  { title: 'Наращивание ногтей', price: '3 500 ₽' },
  { title: 'Покрытие гель-лак', price: '1 000 ₽' },
]

export default function InstagramConceptPage() {
  const [bioExpanded, setBioExpanded] = useState(false)

  return (
    <div style={{ background: T.bg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div style={{ maxWidth: 480, margin: '0 auto' }}>

        {/* ═══ HEADER ═══ */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', borderBottom: `1px solid ${T.border}` }}>
          <button style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: T.dark }}>←</button>
          <span style={{ fontSize: 15, fontWeight: 700, color: T.dark }}>Профиль</span>
          <button style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: T.dark }}>↗</button>
        </div>

        {/* ═══ AVATAR + NAME ═══ */}
        <div style={{ textAlign: 'center', padding: '24px 20px 0' }}>
          <div style={{ width: 96, height: 96, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, margin: '0 auto', boxShadow: '0 4px 16px rgba(124,58,237,0.2)' }} />
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700, color: T.dark, margin: '12px 0 0' }}>Елена Смирнова</h1>
          <p style={{ fontSize: 14, color: T.muted, margin: '4px 0 0' }}>Мастер маникюра · Екатеринбург</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: T.success }} />
            <span style={{ fontSize: 12, color: T.success, fontWeight: 600 }}>Онлайн</span>
          </div>
        </div>

        {/* ═══ STATS BAR ═══ */}
        <div style={{ display: 'flex', margin: '20px 20px 0', border: `1px solid ${T.border}`, borderRadius: 16, overflow: 'hidden', background: T.white }}>
          {[
            { value: '127', label: 'визитов' },
            { value: '4.8', label: 'рейтинг' },
            { value: '2 г', label: 'стаж' },
          ].map((s, i) => (
            <div key={s.label} style={{ flex: 1, textAlign: 'center', padding: '14px 0', borderLeft: i > 0 ? `1px solid ${T.border}` : 'none' }}>
              <p style={{ fontSize: 20, fontWeight: 700, color: T.dark, margin: 0 }}>{s.value}</p>
              <p style={{ fontSize: 11, color: T.muted, margin: '2px 0 0' }}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* ═══ ACTION BUTTONS ═══ */}
        <div style={{ display: 'flex', gap: 10, padding: '16px 20px 0' }}>
          <button style={{ flex: 1, height: 44, borderRadius: 12, background: T.violet, color: '#fff', border: 'none', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>Записаться</button>
          <button style={{ flex: 1, height: 44, borderRadius: 12, background: 'transparent', color: T.violet, border: `2px solid ${T.violet}`, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>Написать</button>
        </div>

        {/* ═══ INFO PILLS ═══ */}
        <div style={{ display: 'flex', gap: 8, padding: '14px 20px 0', overflowX: 'auto', scrollbarWidth: 'none' }}>
          {['📍 ул. Малышева 51', '🕐 ~15 мин', '🛡 Отмена за 24ч'].map(t => (
            <span key={t} style={{ flexShrink: 0, fontSize: 12, color: T.muted, background: T.light, padding: '6px 12px', borderRadius: 16, whiteSpace: 'nowrap' }}>{t}</span>
          ))}
        </div>

        {/* ═══ BIO ═══ */}
        <div style={{ padding: '14px 20px 0' }}>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: T.dark, margin: 0, ...(bioExpanded ? {} : { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as any, overflow: 'hidden' }) }}>
            Делаю красивые ногти уже 5 лет. Специализируюсь на сложных дизайнах, наращивании и аппаратном маникюре. Использую только премиальные материалы от CND, OPI и Luxio. Постоянно обучаюсь у лучших мастеров России.
          </p>
          {!bioExpanded && (
            <button onClick={() => setBioExpanded(true)} style={{ background: 'none', border: 'none', color: T.violet, fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: '4px 0' }}>Ещё</button>
          )}
        </div>

        {/* ═══ PORTFOLIO GRID ═══ */}
        <div style={{ padding: '20px 20px 0' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, borderRadius: 4, overflow: 'hidden' }}>
            {GRID_COLORS.map((c, i) => (
              <div key={i} style={{ position: 'relative', aspectRatio: '1/1', background: `linear-gradient(135deg, ${c}, ${c}88)` }}>
                {i === 8 && (
                  <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 18, fontWeight: 700 }}>+11</div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* ═══ SERVICES ═══ */}
        <div style={{ padding: '24px 20px 0' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 12px' }}>Услуги</h2>
          {SERVICES.map((s, i) => (
            <div key={s.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: i < SERVICES.length - 1 ? `1px solid ${T.border}` : 'none' }}>
              <span style={{ fontSize: 14, color: T.dark }}>{s.title}</span>
              <span style={{ fontSize: 14, fontWeight: 700, color: T.violet }}>{s.price}</span>
            </div>
          ))}
        </div>

        {/* ═══ REVIEWS ═══ */}
        <div style={{ padding: '24px 20px 0' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 12px' }}>Отзывы</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <span style={{ fontSize: 36, fontWeight: 700, color: T.dark }}>4.8</span>
            <div>
              <div style={{ color: T.gold, fontSize: 16, letterSpacing: 2 }}>★★★★★</div>
              <p style={{ fontSize: 12, color: T.muted, margin: '2px 0 0' }}>24 отзыва</p>
            </div>
          </div>
          {['Отличный мастер! Маникюр идеальный, держится 3 недели. — Мария', 'Всегда довольна результатом, очень аккуратная работа. — Анна'].map((r, i) => (
            <p key={i} style={{ fontSize: 13, lineHeight: 1.5, color: T.dark, margin: '0 0 8px', padding: '10px 14px', background: T.light, borderRadius: 12 }}>{r}</p>
          ))}
        </div>

        {/* ═══ SCHEDULE ═══ */}
        <div style={{ padding: '24px 20px 20px' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 12px' }}>Расписание</h2>
          <div style={{ fontSize: 13, color: T.muted, lineHeight: 2 }}>
            <p style={{ margin: 0 }}>Пн – Пт: <strong style={{ color: T.dark }}>09:00 – 18:00</strong></p>
            <p style={{ margin: 0 }}>Сб: <strong style={{ color: T.dark }}>10:00 – 15:00</strong></p>
            <p style={{ margin: 0 }}>Вс: <em>Выходной</em></p>
          </div>
        </div>

        <div style={{ height: 40 }} />
      </div>
    </div>
  )
}
