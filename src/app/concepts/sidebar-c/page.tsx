/* eslint-disable */
'use client'
import { useState } from 'react'

const T = { violet: '#7C3AED', bg: '#FAFAF8', white: '#FFFFFF', border: '#E8DEFF', muted: '#6B5F85', dark: '#1A1625', light: '#F5F0FF', tinted: '#F9F7FC', gold: '#D4AF37' }

const NAV = [
  { icon: '📊', label: 'Дашборд' }, { icon: '📅', label: 'Записи' }, { icon: '👥', label: 'Клиенты' },
  { icon: '✂️', label: 'Услуги' }, { icon: '🕐', label: 'Расписание' }, { icon: '📷', label: 'Портфолио' },
  { icon: '⭐', label: 'Отзывы' }, { icon: '📈', label: 'Аналитика' },
]
const BOTTOM = [
  { icon: '🔔', label: 'Уведомления' }, { icon: '👤', label: 'Профиль' }, { icon: '👑', label: 'Подписка' },
]

export default function SidebarC() {
  const [activeIdx, setActiveIdx] = useState(9)

  return (
    <div style={{ display: 'flex', minHeight: '100vh', fontFamily: 'system-ui' }}>
      {/* ═══ SIDEBAR C — Tinted background, full height ═══ */}
      <aside style={{
        position: 'sticky', top: 0, height: '100vh',
        width: 220, flexShrink: 0,
        display: 'flex', flexDirection: 'column',
        background: T.tinted,
      }}>
        {/* Logo */}
        <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 20px', gap: 8 }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 18, fontWeight: 700, background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Qleex</span>
          <span style={{ fontSize: 9, fontWeight: 700, background: `${T.violet}15`, color: T.violet, padding: '2px 8px', borderRadius: 12 }}>Master</span>
        </div>

        {/* User */}
        <div style={{ margin: '0 10px 8px', display: 'flex', alignItems: 'center', gap: 10, background: T.white, borderRadius: 14, padding: '10px 12px', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ width: 32, height: 32, borderRadius: 10, background: `${T.violet}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: T.violet }}>ТМ</div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: T.dark }}>Тест Мастер</div>
            <div style={{ fontSize: 10, color: T.muted }}>+79990000002</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '4px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map((item, i) => {
            const active = activeIdx === i
            return (
              <button key={item.label} onClick={() => setActiveIdx(i)} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: active ? 600 : 500, width: '100%', textAlign: 'left',
                background: active ? T.white : 'transparent',
                color: active ? T.violet : T.muted,
                boxShadow: active ? '0 1px 4px rgba(0,0,0,0.05)' : 'none',
                transition: 'all 0.15s',
              }}>
                <span style={{ fontSize: 15, opacity: active ? 1 : 0.6 }}>{item.icon}</span>
                {item.label}
              </button>
            )
          })}
        </nav>

        {/* Bottom */}
        <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {BOTTOM.map((item, i) => {
            const idx = NAV.length + i
            const active = activeIdx === idx
            return (
              <button key={item.label} onClick={() => setActiveIdx(idx)} style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: active ? 600 : 500, width: '100%', textAlign: 'left',
                background: active ? T.white : 'transparent',
                color: active ? T.violet : T.muted,
                boxShadow: active ? '0 1px 4px rgba(0,0,0,0.05)' : 'none',
              }}>
                <span style={{ fontSize: 15, opacity: active ? 1 : 0.6 }}>{item.icon}</span>
                {item.label}
              </button>
            )
          })}
          <div style={{ borderTop: `1px solid ${T.border}`, marginTop: 4, paddingTop: 6 }}>
            <button style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, color: '#EF444480', background: 'transparent', width: '100%', textAlign: 'left' }}>
              <span style={{ fontSize: 15 }}>🚪</span> Выйти
            </button>
          </div>
        </div>
      </aside>

      {/* Content */}
      <main style={{ flex: 1, background: T.white, padding: '32px 40px' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: T.dark, margin: '0 0 8px' }}>Мой профиль</h1>
        <p style={{ fontSize: 14, color: T.muted, margin: '0 0 24px' }}>Вариант C — Tinted sidebar (#F9F7FC), контент на белом</p>
        <div style={{ maxWidth: 700, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {['Имя / название', 'Город', 'О себе', 'Ссылка на фото', 'Instagram', 'TikTok'].map(label => (
            <div key={label}>
              <label style={{ fontSize: 13, fontWeight: 500, color: T.dark, marginBottom: 6, display: 'block' }}>{label}</label>
              <input style={{ width: '100%', padding: '10px 14px', borderRadius: 12, border: `1px solid ${T.border}`, fontSize: 14, background: T.bg, outline: 'none' }} placeholder={label} />
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
