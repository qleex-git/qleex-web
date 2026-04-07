/* eslint-disable */
'use client'

import { useState } from 'react'

const T = {
  violet: '#7C3AED', gold: '#D4AF37', bg: '#FAFAF8', dark: '#1A1625',
  muted: '#6B5F85', light: '#F5F0FF', border: '#E8DEFF', white: '#FFFFFF',
  success: '#059669', placeholder: '#8B7FA8',
}

const PHOTOS = [
  'linear-gradient(135deg, #7C3AED 0%, #C084FC 100%)',
  'linear-gradient(135deg, #D4AF37 0%, #F59E0B 100%)',
  'linear-gradient(135deg, #EC4899 0%, #F472B6 100%)',
  'linear-gradient(135deg, #7C3AED 0%, #D4AF37 100%)',
  'linear-gradient(135deg, #6366F1 0%, #A78BFA 100%)',
  'linear-gradient(135deg, #F59E0B 0%, #D4AF37 100%)',
]

const SERVICES = [
  { title: 'Маникюр классический', duration: '60 мин', price: '1 500 ₽' },
  { title: 'Педикюр', duration: '90 мин', price: '2 000 ₽' },
  { title: 'Наращивание ногтей', duration: '120 мин', price: '3 500 ₽' },
  { title: 'Покрытие гель-лак', duration: '45 мин', price: '1 000 ₽' },
  { title: 'Дизайн ногтей', duration: '30 мин', price: '500 ₽' },
]

const REVIEWS = [
  { stars: 5, text: 'Очень довольна результатом! Маникюр держится уже 3 недели. Обязательно вернусь снова.', name: 'Мария К.', date: 'Март 2026' },
  { stars: 5, text: 'Лучший мастер в городе, всегда идеальный результат и приятная атмосфера.', name: 'Анна П.', date: 'Февраль 2026' },
  { stars: 4, text: 'Хороший сервис, рекомендую всем. Записалась повторно.', name: 'Ольга С.', date: 'Январь 2026' },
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
  { stars: 5, count: 20, pct: 83 }, { stars: 4, count: 3, pct: 12 },
  { stars: 3, count: 1, pct: 4 }, { stars: 2, count: 0, pct: 0 }, { stars: 1, count: 0, pct: 0 },
]

export default function FreshaDesktopPage() {
  const [selectedPhoto, setSelectedPhoto] = useState(0)

  return (
    <div style={{ background: T.bg, minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Top bar */}
      <div style={{ borderBottom: `1px solid ${T.border}`, background: T.white, padding: '12px 0' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 40px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: T.dark }}>←</button>
            <span style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700, color: T.violet }}>Qleex</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button style={{ background: 'none', border: `1px solid ${T.border}`, borderRadius: 10, padding: '8px 16px', fontSize: 13, cursor: 'pointer', color: T.dark }}>♡ Сохранить</button>
            <button style={{ background: 'none', border: `1px solid ${T.border}`, borderRadius: 10, padding: '8px 16px', fontSize: 13, cursor: 'pointer', color: T.dark }}>↗ Поделиться</button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 40px' }}>
        {/* ═══ PHOTO GALLERY — 2 columns ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, borderRadius: 20, overflow: 'hidden', height: 480 }}>
          {/* Main photo */}
          <div
            style={{ background: PHOTOS[selectedPhoto], cursor: 'pointer', position: 'relative' }}
            onClick={() => setSelectedPhoto((selectedPhoto + 1) % PHOTOS.length)}
          >
            <div style={{ position: 'absolute', bottom: 16, left: 16, display: 'flex', gap: 6 }}>
              {PHOTOS.map((_, i) => (
                <div key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: i === selectedPhoto ? '#fff' : 'rgba(255,255,255,0.4)', cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setSelectedPhoto(i) }} />
              ))}
            </div>
          </div>
          {/* Side grid — 2x2 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 8 }}>
            {PHOTOS.slice(1, 5).map((bg, i) => (
              <div key={i} style={{ background: bg, cursor: 'pointer' }} onClick={() => setSelectedPhoto(i + 1)} />
            ))}
          </div>
        </div>

        {/* ═══ TWO COLUMN LAYOUT ═══ */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 380px', gap: 48, marginTop: 36 }}>

          {/* LEFT — main content */}
          <div>
            {/* Profile */}
            <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
              <div style={{ width: 80, height: 80, borderRadius: 20, background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, flexShrink: 0 }} />
              <div>
                <h1 style={{ fontFamily: "Georgia, serif", fontSize: 32, fontWeight: 700, color: T.dark, margin: 0 }}>Елена Смирнова</h1>
                <p style={{ fontSize: 15, color: T.muted, margin: '4px 0 0' }}>Мастер маникюра · Екатеринбург</p>
              </div>
            </div>

            {/* Meta row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 16, flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14 }}>
                <span style={{ color: T.gold }}>★</span> <strong>4.8</strong> <span style={{ color: T.muted }}>(24 отзыва)</span>
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, color: T.success, fontWeight: 600 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: T.success }} />Онлайн
              </span>
              <span style={{ fontSize: 13, color: T.muted }}>📍 ул. Малышева 51</span>
              <span style={{ fontSize: 13, color: T.muted }}>🕐 Ответ ~15 мин</span>
            </div>

            {/* Trust pills */}
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              {['127 визитов', '~15 мин ответ', '2 года на Qleex', '🛡 Бесплатная отмена'].map(t => (
                <span key={t} style={{ background: T.light, color: T.violet, fontSize: 12, fontWeight: 600, padding: '8px 14px', borderRadius: 20 }}>{t}</span>
              ))}
            </div>

            {/* Bio */}
            <p style={{ fontSize: 15, lineHeight: 1.7, color: T.dark, marginTop: 20, paddingBottom: 20, borderBottom: `1px solid ${T.border}` }}>
              Делаю красивые ногти уже 5 лет. Специализируюсь на сложных дизайнах, наращивании и аппаратном маникюре. Использую только премиальные материалы от CND, OPI и Luxio. Постоянно обучаюсь у лучших мастеров России.
            </p>

            {/* Services */}
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 600, color: T.dark, margin: '28px 0 16px' }}>Услуги</h2>
            {SERVICES.map((s, i) => (
              <div key={s.title} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 0', borderBottom: `1px solid ${T.border}` }}>
                <div>
                  <p style={{ fontSize: 15, fontWeight: 600, color: T.dark, margin: 0 }}>{s.title}</p>
                  <p style={{ fontSize: 13, color: T.muted, margin: '2px 0 0' }}>{s.duration}</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span style={{ fontSize: 16, fontWeight: 700, color: T.violet }}>{s.price}</span>
                  <button style={{ padding: '8px 20px', border: `1.5px solid ${T.violet}`, borderRadius: 10, background: 'transparent', color: T.violet, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>Записаться</button>
                </div>
              </div>
            ))}

            {/* Reviews */}
            <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 600, color: T.dark, margin: '36px 0 16px' }}>Отзывы (24)</h2>
            <div style={{ display: 'flex', gap: 20, marginBottom: 20 }}>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontSize: 48, fontWeight: 700, color: T.dark, margin: 0, lineHeight: 1 }}>4.8</p>
                <div style={{ color: T.gold, fontSize: 16, marginTop: 4 }}>★★★★★</div>
              </div>
              <div style={{ flex: 1, maxWidth: 300 }}>
                {BARS.map(b => (
                  <div key={b.stars} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 12, color: T.muted, width: 16 }}>{b.stars}</span>
                    <div style={{ flex: 1, height: 6, background: T.border, borderRadius: 3, overflow: 'hidden' }}>
                      <div style={{ width: `${b.pct}%`, height: '100%', background: T.violet, borderRadius: 3 }} />
                    </div>
                    <span style={{ fontSize: 12, color: T.muted, width: 24, textAlign: 'right' }}>{b.count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
              {REVIEWS.map(r => (
                <div key={r.name} style={{ background: T.white, borderRadius: 16, padding: 20, border: `1px solid ${T.border}` }}>
                  <div style={{ color: T.gold, fontSize: 13, letterSpacing: 2 }}>{'★'.repeat(r.stars)}</div>
                  <p style={{ fontSize: 14, lineHeight: 1.6, color: T.dark, margin: '10px 0' }}>{r.text}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: T.dark }}>{r.name}</span>
                    <span style={{ fontSize: 12, color: T.muted }}>{r.date}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT — Sticky sidebar */}
          <div>
            <div style={{ position: 'sticky', top: 24 }}>
              {/* Booking card */}
              <div style={{ background: T.white, borderRadius: 20, padding: 24, border: `1px solid ${T.border}`, boxShadow: '0 4px 24px rgba(0,0,0,0.06)' }}>
                <p style={{ fontSize: 13, color: T.muted, margin: '0 0 4px' }}>от</p>
                <p style={{ fontSize: 28, fontWeight: 700, color: T.dark, margin: '0 0 16px' }}>1 000 ₽</p>
                <button style={{ width: '100%', padding: '14px 0', background: T.violet, color: '#fff', border: 'none', borderRadius: 14, fontSize: 15, fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 16px rgba(124,58,237,0.25)' }}>
                  Записаться
                </button>
                <p style={{ textAlign: 'center', fontSize: 12, color: T.muted, marginTop: 8 }}>🛡 Бесплатная отмена за 24 ч</p>
              </div>

              {/* Schedule */}
              <div style={{ background: T.white, borderRadius: 20, padding: 20, border: `1px solid ${T.border}`, marginTop: 16 }}>
                <h3 style={{ fontFamily: "Georgia, serif", fontSize: 16, fontWeight: 600, color: T.dark, margin: '0 0 12px' }}>Расписание</h3>
                {SCHEDULE.map((s, i) => (
                  <div key={s.day} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: s.today ? T.light : 'transparent' }}>
                    <span style={{ fontSize: 13, fontWeight: s.today ? 700 : 400, color: s.today ? T.violet : T.dark }}>{s.day}</span>
                    <span style={{ fontSize: 13, color: s.time === 'Выходной' ? T.placeholder : (s.today ? T.violet : T.muted), fontStyle: s.time === 'Выходной' ? 'italic' : 'normal' }}>{s.time}</span>
                  </div>
                ))}
              </div>

              {/* Social */}
              <div style={{ background: T.white, borderRadius: 20, padding: 20, border: `1px solid ${T.border}`, marginTop: 16 }}>
                <h3 style={{ fontSize: 13, fontWeight: 600, color: T.muted, margin: '0 0 10px' }}>Социальные сети</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  <a href="#" style={{ padding: '6px 14px', borderRadius: 10, border: `1px solid ${T.border}`, fontSize: 13, color: T.dark, textDecoration: 'none' }}>📷 Instagram</a>
                  <a href="#" style={{ padding: '6px 14px', borderRadius: 10, border: `1px solid ${T.border}`, fontSize: 13, color: T.dark, textDecoration: 'none' }}>🎵 TikTok</a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Similar masters */}
        <div style={{ marginTop: 48, paddingTop: 32, borderTop: `1px solid ${T.border}` }}>
          <h2 style={{ fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 600, color: T.dark, margin: '0 0 16px' }}>Похожие мастера</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            {['Анна К.', 'Дарья М.', 'Ирина С.', 'Марина Л.'].map(n => (
              <div key={n} style={{ background: T.white, borderRadius: 16, padding: 20, border: `1px solid ${T.border}`, textAlign: 'center', cursor: 'pointer' }}>
                <div style={{ width: 64, height: 64, borderRadius: '50%', background: `linear-gradient(135deg, ${T.violet}, ${T.gold})`, margin: '0 auto 10px' }} />
                <p style={{ fontSize: 15, fontWeight: 600, color: T.dark, margin: 0 }}>{n}</p>
                <p style={{ fontSize: 13, color: T.muted, margin: '2px 0' }}>Маникюр</p>
                <p style={{ fontSize: 13, color: T.gold }}>★ 4.7</p>
              </div>
            ))}
          </div>
        </div>

        <div style={{ height: 60 }} />
      </div>
    </div>
  )
}
