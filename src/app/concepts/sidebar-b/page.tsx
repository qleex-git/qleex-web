/* eslint-disable */
'use client'
import { useState } from 'react'

const T = { violet: '#7C3AED', bg: '#F4F2F7', white: '#FFFFFF', border: '#E8DEFF', muted: '#6B5F85', dark: '#1A1625', light: '#F5F0FF', gold: '#D4AF37' }

const NAV = [
  { icon: '📊', label: 'Дашборд' }, { icon: '📅', label: 'Записи' }, { icon: '👥', label: 'Клиенты' },
  { icon: '✂️', label: 'Услуги' }, { icon: '🕐', label: 'Расписание' }, { icon: '📷', label: 'Портфолио' },
  { icon: '⭐', label: 'Отзывы' }, { icon: '📈', label: 'Аналитика' },
]
const BOTTOM = [
  { icon: '🔔', label: 'Уведомления' }, { icon: '👤', label: 'Профиль' }, { icon: '👑', label: 'Подписка' },
]

export default function SidebarB() {
  const [activeIdx, setActiveIdx] = useState(9)

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: T.bg, fontFamily: 'system-ui', padding: 12 }}>
      {/* ═══ SIDEBAR B — Floating card with gap ═══ */}
      <aside style={{
        position: 'sticky', top: 12, height: 'calc(100vh - 24px)',
        width: 208, flexShrink: 0,
        display: 'flex', flexDirection: 'column',
        background: T.white,
        borderRadius: 20,
        boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
        marginRight: 12,
        overflow: 'hidden',
      }}>
        {/* Logo */}
        <div style={{ height: 52, display: 'flex', alignItems: 'center', padding: '0 16px', gap: 8 }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 18, fontWeight: 700, background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>Qleex</span>
          <span style={{ fontSize: 9, fontWeight: 700, background: `${T.violet}15`, color: T.violet, padding: '2px 8px', borderRadius: 12 }}>Master</span>
        </div>

        {/* User */}
        <div style={{ margin: '0 8px 4px', display: 'flex', alignItems: 'center', gap: 10, background: T.light, borderRadius: 12, padding: '8px 12px' }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: `${T.violet}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: T.violet }}>ТМ</div>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: T.dark }}>Тест Мастер</div>
            <div style={{ fontSize: 10, color: T.muted }}>+79990000002</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 1, overflowY: 'auto' }}>
          {NAV.map((item, i) => (
            <button key={item.label} onClick={() => setActiveIdx(i)} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, width: '100%', textAlign: 'left',
              background: activeIdx === i ? T.violet : 'transparent',
              color: activeIdx === i ? '#fff' : T.muted,
              boxShadow: activeIdx === i ? `0 2px 8px ${T.violet}30` : 'none',
            }}>
              <span style={{ fontSize: 15 }}>{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>

        {/* Bottom */}
        <div style={{ borderTop: `1px solid ${T.border}`, padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 1 }}>
          {BOTTOM.map((item, i) => (
            <button key={item.label} onClick={() => setActiveIdx(NAV.length + i)} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, width: '100%', textAlign: 'left',
              background: activeIdx === NAV.length + i ? T.violet : 'transparent',
              color: activeIdx === NAV.length + i ? '#fff' : T.muted,
            }}>
              <span style={{ fontSize: 15 }}>{item.icon}</span>{item.label}
            </button>
          ))}
          <button style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 12px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 500, color: '#EF4444', background: 'transparent', width: '100%', textAlign: 'left' }}>
            <span style={{ fontSize: 15 }}>🚪</span> Выйти
          </button>
        </div>
      </aside>

      {/* Content */}
      <main style={{ flex: 1, background: T.white, borderRadius: 20, padding: '32px 40px', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: T.dark, margin: '0 0 8px' }}>Мой профиль</h1>
        <p style={{ fontSize: 14, color: T.muted, margin: '0 0 24px' }}>Вариант B — Floating card sidebar, фон #F4F2F7</p>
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
