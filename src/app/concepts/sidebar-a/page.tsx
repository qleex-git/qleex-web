/* eslint-disable */
'use client'
import { useState } from 'react'

const T = { violet: '#7C3AED', bg: '#FAFAF8', white: '#FFFFFF', border: '#E8DEFF', muted: '#6B5F85', dark: '#1A1625', light: '#F5F0FF', gold: '#D4AF37' }

const NAV = [
  { icon: '📊', label: 'Дашборд', active: false },
  { icon: '📅', label: 'Записи', active: false },
  { icon: '👥', label: 'Клиенты', active: false },
  { icon: '✂️', label: 'Услуги', active: false },
  { icon: '🕐', label: 'Расписание', active: false },
  { icon: '📷', label: 'Портфолио', active: false },
  { icon: '⭐', label: 'Отзывы', active: false },
  { icon: '📈', label: 'Аналитика', active: false },
]

const BOTTOM = [
  { icon: '🔔', label: 'Уведомления' },
  { icon: '👤', label: 'Профиль', active: true },
  { icon: '👑', label: 'Подписка' },
]

export default function SidebarA() {
  const [activeIdx, setActiveIdx] = useState(9) // Profile

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: T.bg, fontFamily: 'system-ui' }}>
      {/* ═══ SIDEBAR A — Full height, sticky, white ═══ */}
      <aside style={{
        position: 'sticky', top: 0, height: '100vh',
        width: 208, flexShrink: 0,
        display: 'flex', flexDirection: 'column',
        background: T.white,
        borderRight: `1px solid ${T.border}`,
      }}>
        {/* Logo */}
        <div style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 16px', gap: 8 }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 18, fontWeight: 700, background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Qleex</span>
          <span style={{ fontSize: 9, fontWeight: 700, background: `${T.violet}15`, color: T.violet, padding: '2px 8px', borderRadius: 12 }}>Master</span>
        </div>

        {/* User */}
        <div style={{ margin: '0 8px 4px', display: 'flex', alignItems: 'center', gap: 10, background: T.light, borderRadius: 12, padding: '10px 12px' }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: `${T.violet}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: T.violet }}>ТМ</div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: T.dark }}>Тест Мастер</div>
            <div style={{ fontSize: 10, color: T.muted }}>+79990000002</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '8px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map((item, i) => (
            <button key={item.label} onClick={() => setActiveIdx(i)} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, width: '100%', textAlign: 'left',
              background: activeIdx === i ? T.violet : 'transparent',
              color: activeIdx === i ? '#fff' : T.muted,
              boxShadow: activeIdx === i ? `0 2px 8px ${T.violet}30` : 'none',
              transition: 'all 0.15s',
            }}>
              <span style={{ fontSize: 16 }}>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        {/* Bottom */}
        <div style={{ borderTop: `1px solid ${T.border}`, padding: '8px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {BOTTOM.map((item, i) => (
            <button key={item.label} onClick={() => setActiveIdx(NAV.length + i)} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, width: '100%', textAlign: 'left',
              background: activeIdx === NAV.length + i ? T.violet : 'transparent',
              color: activeIdx === NAV.length + i ? '#fff' : T.muted,
              transition: 'all 0.15s',
            }}>
              <span style={{ fontSize: 16 }}>{item.icon}</span>
              {item.label}
            </button>
          ))}
          <button style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, color: '#EF4444', background: 'transparent', width: '100%', textAlign: 'left' }}>
            <span style={{ fontSize: 16 }}>🚪</span> Выйти
          </button>
        </div>
      </aside>

      {/* Content */}
      <main style={{ flex: 1, padding: '32px 40px' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: T.dark, margin: '0 0 8px' }}>Мой профиль</h1>
        <p style={{ fontSize: 14, color: T.muted, margin: '0 0 24px' }}>Вариант A — Sidebar sticky full height, белый</p>
        <div style={{ maxWidth: 700, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {['Имя / название', 'Город', 'О себе', 'Ссылка на фото', 'Instagram', 'TikTok'].map(label => (
            <div key={label}>
              <label style={{ fontSize: 13, fontWeight: 500, color: T.dark, marginBottom: 6, display: 'block' }}>{label}</label>
              <input style={{ width: '100%', padding: '10px 14px', borderRadius: 12, border: `1px solid ${T.border}`, fontSize: 14, background: T.white, outline: 'none' }} placeholder={label} />
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
