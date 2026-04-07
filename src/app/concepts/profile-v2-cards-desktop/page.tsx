/* eslint-disable */
'use client'

import { useState } from 'react'

const T = {
  violet: '#7C3AED', gold: '#D4AF37', pageBg: '#F4F2F7', card: '#FFFFFF',
  dark: '#1A1625', muted: '#6B5F85', light: '#F5F0FF', tinted: '#F9F7FC',
  border: '#E8DEFF', divider: '#F0ECF5', success: '#059669',
}

const Card = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <div style={{ background: T.card, borderRadius: 24, padding: 28, boxShadow: '0 1px 4px rgba(0,0,0,0.05)', ...style }}>
    {children}
  </div>
)

const PHOTOS = [
  'linear-gradient(135deg, #7C3AED, #C084FC)', 'linear-gradient(135deg, #D4AF37, #F59E0B)',
  'linear-gradient(135deg, #EC4899, #F472B6)', 'linear-gradient(135deg, #7C3AED, #D4AF37)',
  'linear-gradient(135deg, #6366F1, #A78BFA)', 'linear-gradient(135deg, #F59E0B, #EC4899)',
]

const SERVICES = [
  { title: 'Маникюр классический', duration: '60 мин', price: '1 500 ₽' },
  { title: 'Педикюр', duration: '90 мин', price: '2 000 ₽' },
  { title: 'Наращивание ногтей', duration: '120 мин', price: '3 500 ₽' },
  { title: 'Покрытие гель-лак', duration: '45 мин', price: '1 000 ₽' },
  { title: 'Дизайн ногтей', duration: '30 мин', price: '500 ₽' },
]

const SCHEDULE = [
  { day: 'Пн', time: '09:00 – 18:00', today: false },
  { day: 'Вт', time: '09:00 – 18:00', today: true },
  { day: 'Ср', time: '09:00 – 18:00', today: false },
  { day: 'Чт', time: '09:00 – 18:00', today: false },
  { day: 'Пт', time: '09:00 – 18:00', today: false },
  { day: 'Сб', time: '10:00 – 15:00', today: false },
  { day: 'Вс', time: 'Выходной', today: false },
]

const BARS = [
  { s: 5, p: 83 }, { s: 4, p: 12 }, { s: 3, p: 4 }, { s: 2, p: 0 }, { s: 1, p: 0 },
]

export default function CardsDesktopPage() {
  return (
    <div style={{ background: T.pageBg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Nav */}
      <div style={{ background: T.card, borderBottom: `1px solid ${T.divider}`, padding: '12px 0' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 40px', display: 'flex', alignItems: 'center', gap: 16 }}>
          <button style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: T.dark }}>←</button>
          <span style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700, color: T.violet }}>Qleex</span>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 40px' }}>

        {/* ═══ TWO COLUMN LAYOUT ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 24, alignItems: 'start' }}>

          {/* LEFT COLUMN */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* 1. Profile Card */}
            <Card>
              <div style={{ display: 'flex', gap: 20 }}>
                <div style={{ width: 100, height: 100, borderRadius: 20, background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <h1 style={{ fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 700, color: T.dark, margin: 0 }}>Елена Смирнова</h1>
                  <p style={{ fontSize: 15, color: T.violet, fontWeight: 600, margin: '4px 0 0' }}>Мастер маникюра</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
                    <span style={{ fontSize: 14 }}><span style={{ color: T.gold }}>★</span> <strong>4.8</strong> <span style={{ color: T.muted }}>(24)</span></span>
                    <span style={{ fontSize: 13, color: T.muted }}>📍 Екатеринбург</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: T.success, fontWeight: 600 }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: T.success }} />Онлайн
                    </span>
                  </div>
                </div>
              </div>
              <p style={{ fontSize: 14, lineHeight: 1.7, color: T.dark, margin: '16px 0 0', opacity: 0.85 }}>
                Делаю красивые ногти уже 5 лет. Специализируюсь на сложных дизайнах, наращивании и аппаратном маникюре. Использую только премиальные материалы.
              </p>
              <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                <a href="#" style={{ padding: '6px 14px', borderRadius: 10, border: `1px solid ${T.border}`, fontSize: 13, color: T.dark, textDecoration: 'none' }}>📷 @elena_nails</a>
                <a href="#" style={{ padding: '6px 14px', borderRadius: 10, border: `1px solid ${T.border}`, fontSize: 13, color: T.dark, textDecoration: 'none' }}>🎵 @elena_nails</a>
              </div>
            </Card>

            {/* 2. Gallery Card */}
            <Card style={{ padding: '20px 0 20px 28px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingRight: 28, marginBottom: 14 }}>
                <span style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark }}>Примеры работ</span>
                <span style={{ fontSize: 13, color: T.muted }}>20 фото</span>
              </div>
              <div style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollbarWidth: 'none', paddingRight: 28 }}>
                {PHOTOS.map((bg, i) => (
                  <div key={i} style={{ flexShrink: 0, width: 200, aspectRatio: '3/4', background: bg, borderRadius: 16, cursor: 'pointer' }} />
                ))}
              </div>
            </Card>

            {/* 3. Stats Card */}
            <Card>
              <div style={{ display: 'flex', gap: 12 }}>
                {[
                  { emoji: '🕐', value: '~15 мин', label: 'ответ' },
                  { emoji: '👥', value: '127', label: 'визитов' },
                  { emoji: '📅', value: '2 года', label: 'стаж' },
                  { emoji: '🛡', value: 'За 24 ч', label: 'бесплатная отмена' },
                ].map(s => (
                  <div key={s.label} style={{ flex: 1, background: T.tinted, borderRadius: 16, padding: '18px 12px', textAlign: 'center' }}>
                    <div style={{ fontSize: 22 }}>{s.emoji}</div>
                    <p style={{ fontSize: 18, fontWeight: 700, color: T.dark, margin: '6px 0 2px' }}>{s.value}</p>
                    <p style={{ fontSize: 11, color: T.muted, margin: 0 }}>{s.label}</p>
                  </div>
                ))}
              </div>
            </Card>

            {/* 4. Services Card */}
            <Card>
              <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>Услуги</h2>
              {SERVICES.map((s, i) => (
                <div key={s.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: i < SERVICES.length - 1 ? `1px solid ${T.divider}` : 'none' }}>
                  <div>
                    <p style={{ fontSize: 15, fontWeight: 500, color: T.dark, margin: 0 }}>{s.title}</p>
                    <p style={{ fontSize: 12, color: T.muted, margin: '1px 0 0' }}>{s.duration}</p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <span style={{ fontSize: 16, fontWeight: 700, color: T.violet }}>{s.price}</span>
                    <button style={{ padding: '7px 18px', border: `1.5px solid ${T.violet}`, borderRadius: 10, background: 'transparent', color: T.violet, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Записаться</button>
                  </div>
                </div>
              ))}
            </Card>

            {/* 5. Reviews Card */}
            <Card>
              <h2 style={{ fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>Отзывы · 4.8 ★</h2>
              <div style={{ display: 'flex', gap: 32, marginBottom: 16 }}>
                <div style={{ textAlign: 'center' }}>
                  <p style={{ fontSize: 48, fontWeight: 700, color: T.dark, margin: 0, lineHeight: 1 }}>4.8</p>
                  <div style={{ color: T.gold, fontSize: 16, marginTop: 4 }}>★★★★★</div>
                </div>
                <div style={{ flex: 1, maxWidth: 280 }}>
                  {BARS.map(b => (
                    <div key={b.s} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <span style={{ fontSize: 12, color: T.muted, width: 14 }}>{b.s}</span>
                      <div style={{ flex: 1, height: 6, background: T.divider, borderRadius: 3, overflow: 'hidden' }}>
                        <div style={{ width: `${b.p}%`, height: '100%', background: T.violet, borderRadius: 3 }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  { n: 'Мария К.', t: 'Очень довольна! Маникюр держится 3 недели.', s: 5 },
                  { n: 'Анна П.', t: 'Лучший мастер, аккуратно и красиво.', s: 5 },
                ].map(r => (
                  <div key={r.n} style={{ display: 'flex', gap: 10, padding: 14, borderRadius: 12, border: `1px solid ${T.divider}` }}>
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: T.light, flexShrink: 0 }} />
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 600, color: T.dark, margin: 0 }}>{r.n}</p>
                      <div style={{ color: T.gold, fontSize: 11 }}>{'★'.repeat(r.s)}</div>
                      <p style={{ fontSize: 13, color: T.dark, margin: '4px 0 0', lineHeight: 1.4 }}>{r.t}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* RIGHT SIDEBAR — Sticky */}
          <div>
            <div style={{ position: 'sticky', top: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>

              {/* Booking Card */}
              <Card style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.06)' }}>
                <p style={{ fontSize: 13, color: T.muted, margin: '0 0 2px' }}>от</p>
                <p style={{ fontSize: 28, fontWeight: 700, color: T.dark, margin: '0 0 16px' }}>1 000 ₽</p>
                <button style={{ width: '100%', padding: '14px 0', background: T.violet, color: '#fff', border: 'none', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 16px rgba(124,58,237,0.25)' }}>
                  Записаться
                </button>
                <p style={{ textAlign: 'center', fontSize: 12, color: T.muted, marginTop: 8 }}>🛡 Бесплатная отмена за 24 ч</p>
              </Card>

              {/* Schedule Card */}
              <Card>
                <h3 style={{ fontFamily: "Georgia, serif", fontSize: 16, fontWeight: 600, color: T.dark, margin: '0 0 10px' }}>Расписание</h3>
                {SCHEDULE.map(s => (
                  <div key={s.day} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, background: s.today ? T.light : 'transparent' }}>
                    <span style={{ fontSize: 13, fontWeight: s.today ? 700 : 400, color: s.today ? T.violet : T.dark }}>{s.day}</span>
                    <span style={{ fontSize: 13, color: s.time === 'Выходной' ? T.muted : (s.today ? T.violet : T.muted), fontStyle: s.time === 'Выходной' ? 'italic' : 'normal' }}>{s.time}</span>
                  </div>
                ))}
              </Card>

              {/* Info Card */}
              <Card>
                {[
                  { icon: '📍', text: 'ул. Малышева 51, Екатеринбург' },
                  { icon: '🕐', text: 'Ответ ~15 мин' },
                ].map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: i === 0 ? `1px solid ${T.divider}` : 'none' }}>
                    <span style={{ fontSize: 15 }}>{item.icon}</span>
                    <span style={{ fontSize: 13, color: T.dark }}>{item.text}</span>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        </div>

        {/* Similar */}
        <div style={{ marginTop: 32, paddingTop: 24 }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 20, fontWeight: 600, color: T.dark, margin: '0 0 14px' }}>Похожие мастера</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            {['Анна К.', 'Дарья М.', 'Ирина С.', 'Марина Л.'].map(n => (
              <Card key={n} style={{ padding: 20, textAlign: 'center', cursor: 'pointer' }}>
                <div style={{ width: 56, height: 56, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, margin: '0 auto 10px' }} />
                <p style={{ fontSize: 14, fontWeight: 600, color: T.dark, margin: 0 }}>{n}</p>
                <p style={{ fontSize: 12, color: T.muted, margin: '2px 0' }}>Маникюр</p>
                <p style={{ fontSize: 12, color: T.gold }}>★ 4.7</p>
              </Card>
            ))}
          </div>
        </div>

        <div style={{ height: 48 }} />
      </div>
    </div>
  )
}
