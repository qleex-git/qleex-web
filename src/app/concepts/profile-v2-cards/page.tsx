/* eslint-disable */
'use client'

import { useState } from 'react'

const T = {
  violet: '#7C3AED', gold: '#D4AF37', pageBg: '#F4F2F7', card: '#FFFFFF',
  dark: '#1A1625', muted: '#6B5F85', light: '#F5F0FF', tinted: '#F9F7FC',
  border: '#E8DEFF', divider: '#F0ECF5', success: '#059669',
}

const Card = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <div style={{ background: T.card, borderRadius: 20, padding: '20px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', marginBottom: 12, ...style }}>
    {children}
  </div>
)

const PHOTOS = [
  'linear-gradient(135deg, #7C3AED, #C084FC)',
  'linear-gradient(135deg, #D4AF37, #F59E0B)',
  'linear-gradient(135deg, #EC4899, #F472B6)',
  'linear-gradient(135deg, #7C3AED, #D4AF37)',
  'linear-gradient(135deg, #6366F1, #A78BFA)',
]

const SERVICES = [
  { title: 'Маникюр классический', duration: '60 мин', price: '1 500 ₽' },
  { title: 'Педикюр', duration: '90 мин', price: '2 000 ₽' },
  { title: 'Наращивание ногтей', duration: '120 мин', price: '3 500 ₽' },
  { title: 'Покрытие гель-лак', duration: '45 мин', price: '1 000 ₽' },
]

const SCHEDULE = [
  { day: 'Понедельник', time: '09:00 – 18:00', today: false },
  { day: 'Вторник', time: '09:00 – 18:00', today: true },
  { day: 'Среда', time: '09:00 – 18:00', today: false },
  { day: 'Четверг', time: '09:00 – 18:00', today: false },
  { day: 'Пятница', time: '09:00 – 18:00', today: false },
  { day: 'Суббота', time: '10:00 – 15:00', today: false },
  { day: 'Воскресенье', time: 'Выходной', today: false },
]

const BARS = [
  { stars: 5, pct: 83 }, { stars: 4, pct: 12 }, { stars: 3, pct: 4 },
  { stars: 2, pct: 0 }, { stars: 1, pct: 0 },
]

export default function CardsConceptPage() {
  return (
    <div style={{ background: T.pageBg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div style={{ maxWidth: 480, margin: '0 auto', padding: '12px 12px 40px' }}>

        {/* Back */}
        <button style={{ width: 40, height: 40, borderRadius: '50%', background: T.card, border: 'none', fontSize: 20, cursor: 'pointer', color: T.dark, boxShadow: '0 1px 3px rgba(0,0,0,0.08)', marginBottom: 12 }}>←</button>

        {/* ═══ 1. PROFILE CARD ═══ */}
        <Card>
          <div style={{ display: 'flex', gap: 14 }}>
            <div style={{ width: 80, height: 80, borderRadius: 16, background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1 style={{ fontFamily: "Georgia, serif", fontSize: 20, fontWeight: 700, color: T.dark, margin: 0 }}>Елена Смирнова</h1>
              <p style={{ fontSize: 13, color: T.violet, fontWeight: 600, margin: '2px 0 0' }}>Мастер маникюра</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <span style={{ fontSize: 13, color: T.gold }}>★</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: T.dark }}>4.8</span>
                <span style={{ fontSize: 12, color: T.muted }}>(24)</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <span style={{ fontSize: 12, color: T.muted }}>📍 Екатеринбург</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, color: T.success, fontWeight: 600 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: T.success }} />Онлайн
                </span>
              </div>
            </div>
          </div>
          <p style={{ fontSize: 13, lineHeight: 1.6, color: T.dark, margin: '12px 0 14px', opacity: 0.8 }}>
            Делаю красивые ногти уже 5 лет. Специализируюсь на сложных дизайнах и наращивании.
          </p>
          <button style={{ width: '100%', height: 48, borderRadius: 14, background: T.violet, color: '#fff', border: 'none', fontSize: 15, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 16px rgba(124,58,237,0.25)' }}>
            Записаться · от 1 500 ₽
          </button>
          <p style={{ textAlign: 'center', fontSize: 11, color: T.muted, marginTop: 6 }}>Бесплатная отмена за 24 ч</p>
        </Card>

        {/* ═══ 2. GALLERY CARD ═══ */}
        <Card style={{ padding: '16px 0 16px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: 20, marginBottom: 12 }}>
            <span style={{ fontFamily: "Georgia, serif", fontSize: 15, fontWeight: 600, color: T.dark }}>Примеры работ</span>
            <span style={{ fontSize: 12, color: T.muted }}>20 фото</span>
          </div>
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollbarWidth: 'none', paddingRight: 20 }}>
            {PHOTOS.map((bg, i) => (
              <div key={i} style={{ flexShrink: 0, width: '44%', aspectRatio: '3/4', background: bg, borderRadius: 12 }} />
            ))}
          </div>
        </Card>

        {/* ═══ 3. STATS CARD ═══ */}
        <Card>
          <div style={{ display: 'flex', gap: 8 }}>
            {[
              { emoji: '🕐', value: '~15 мин', label: 'ответ' },
              { emoji: '👥', value: '127', label: 'визитов' },
              { emoji: '📅', value: '2 года', label: 'стаж' },
            ].map(s => (
              <div key={s.label} style={{ flex: 1, background: T.tinted, borderRadius: 12, padding: 12, textAlign: 'center' }}>
                <div style={{ fontSize: 18 }}>{s.emoji}</div>
                <p style={{ fontSize: 16, fontWeight: 700, color: T.dark, margin: '4px 0 1px' }}>{s.value}</p>
                <p style={{ fontSize: 11, color: T.muted, margin: 0 }}>{s.label}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* ═══ 4. SERVICES CARD ═══ */}
        <Card>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 15, fontWeight: 600, color: T.dark, margin: '0 0 12px' }}>Услуги</h2>
          {SERVICES.map((s, i) => (
            <div key={s.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: i < SERVICES.length - 1 ? `1px solid ${T.divider}` : 'none' }}>
              <div>
                <p style={{ fontSize: 14, fontWeight: 500, color: T.dark, margin: 0 }}>{s.title}</p>
                <p style={{ fontSize: 12, color: T.muted, margin: '1px 0 0' }}>{s.duration}</p>
              </div>
              <span style={{ fontSize: 15, fontWeight: 700, color: T.violet }}>{s.price}</span>
            </div>
          ))}
        </Card>

        {/* ═══ 5. REVIEWS CARD ═══ */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12 }}>
            <span style={{ fontFamily: "Georgia, serif", fontSize: 15, fontWeight: 600, color: T.dark }}>Отзывы</span>
            <span style={{ fontSize: 13, color: T.gold }}>· 4.8 ★</span>
          </div>
          <div style={{ marginBottom: 14 }}>
            {BARS.map(b => (
              <div key={b.stars} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                <span style={{ fontSize: 11, color: T.muted, width: 12 }}>{b.stars}</span>
                <div style={{ flex: 1, height: 5, background: T.divider, borderRadius: 3, overflow: 'hidden' }}>
                  <div style={{ width: `${b.pct}%`, height: '100%', background: T.violet, borderRadius: 3 }} />
                </div>
              </div>
            ))}
          </div>
          {[
            { name: 'Мария', stars: 5, text: 'Очень довольна! Маникюр держится 3 недели.' },
            { name: 'Анна', stars: 5, text: 'Лучший мастер, всегда аккуратно и красиво.' },
          ].map(r => (
            <div key={r.name} style={{ display: 'flex', gap: 10, marginBottom: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: T.light, flexShrink: 0 }} />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: T.dark }}>{r.name}</span>
                  <span style={{ fontSize: 11, color: T.gold }}>{'★'.repeat(r.stars)}</span>
                </div>
                <p style={{ fontSize: 13, color: T.dark, margin: '2px 0 0', lineHeight: 1.4, opacity: 0.8 }}>{r.text}</p>
              </div>
            </div>
          ))}
        </Card>

        {/* ═══ 6. SCHEDULE CARD ═══ */}
        <Card>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 15, fontWeight: 600, color: T.dark, margin: '0 0 10px' }}>Расписание</h2>
          {SCHEDULE.map(s => (
            <div key={s.day} style={{
              display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8,
              background: s.today ? T.light : 'transparent',
            }}>
              <span style={{ fontSize: 13, fontWeight: s.today ? 700 : 400, color: s.today ? T.violet : T.dark }}>{s.day}</span>
              <span style={{ fontSize: 13, color: s.time === 'Выходной' ? T.muted : (s.today ? T.violet : T.muted), fontStyle: s.time === 'Выходной' ? 'italic' : 'normal' }}>{s.time}</span>
            </div>
          ))}
        </Card>

        {/* ═══ 7. INFO CARD ═══ */}
        <Card>
          {[
            { icon: '📍', text: 'ул. Малышева 51, Екатеринбург' },
            { icon: '🕐', text: 'Ответ ~15 мин' },
            { icon: '📷', text: '@elena_nails' },
            { icon: '🎵', text: '@elena_nails' },
          ].map((item, i) => (
            <div key={item.text + i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: i < 3 ? `1px solid ${T.divider}` : 'none' }}>
              <span style={{ fontSize: 16 }}>{item.icon}</span>
              <span style={{ fontSize: 13, color: T.dark }}>{item.text}</span>
            </div>
          ))}
        </Card>

        {/* ═══ SIMILAR MASTERS ═══ */}
        <div style={{ padding: '8px 0 0' }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 15, fontWeight: 600, color: T.dark, margin: '0 0 10px', padding: '0 8px' }}>Похожие мастера</h2>
          <div style={{ display: 'flex', gap: 10, overflowX: 'auto', scrollbarWidth: 'none' }}>
            {['Анна К.', 'Дарья М.', 'Ирина С.'].map(n => (
              <div key={n} style={{ flexShrink: 0, width: 130, background: T.card, borderRadius: 16, padding: 14, textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, margin: '0 auto 8px' }} />
                <p style={{ fontSize: 13, fontWeight: 600, color: T.dark, margin: 0 }}>{n}</p>
                <p style={{ fontSize: 11, color: T.gold, margin: '2px 0 0' }}>★ 4.7</p>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  )
}
