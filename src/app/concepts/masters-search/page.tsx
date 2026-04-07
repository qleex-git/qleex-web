/*
 * ============================================================================
 * CONCEPT: Masters Search & Catalog — Qleex Beauty Booking
 * ============================================================================
 * Design System: Soft UI Evolution — Marketplace / Directory pattern
 * ui-ux-pro-max: Marketplace Directory, Trust & Authority, Soft UI Evolution
 * Typography: Lora (display) + Inter (body) — luxury editorial
 * Palette: Violet #7C3AED + Gold #D4AF37 on Warm White #FAFAF8
 * Pattern: Hero Search → Category Chips → Featured Rail → Sidebar+Grid
 * UX: 44px touch targets, 4.5:1 contrast, focus states, reduced-motion
 * ============================================================================
 */

'use client'

import { useState, useEffect, useRef, useMemo } from 'react'

/* ── Tokens ───────────────────────────────────────────────────────── */

const T = {
  violet: '#7C3AED',
  violetHover: '#6D28D9',
  gold: '#D4AF37',
  dark: '#1A1625',
  warmWhite: '#FAFAF8',
  violetLight: '#F5F0FF',
  violetBorder: '#E8DEFF',
  violetFocus: '#C4B5FD',
  violetMuted: '#F0ECF5',
  goldLight: '#FBF7EE',
  goldBorder: '#EDE4CF',
  goldText: '#B8960C',
  textDeep: '#4B3A6E',
  textSecondary: '#6B5F85',
  textMuted: '#8B7FA8',
  textPlaceholder: '#B0A4C8',
  success: '#059669',
  white: '#FFFFFF',
  footerSurface: '#F5F3FA',
}

/* ── Mock data ────────────────────────────────────────────────────── */

const MASTERS = [
  { id: '1', name: 'Анна Волкова', specialty: 'Колорист', city: 'Москва, Патриаршие', rating: 4.9, reviews: 312, price: 3500, featured: true, nextSlot: 'Сегодня, 15:00', verified: true, yearsExp: 8 },
  { id: '2', name: 'Мария Козлова', specialty: 'Nail-мастер', city: 'Москва, Арбат', rating: 5.0, reviews: 189, price: 2500, featured: true, nextSlot: 'Завтра, 10:00', verified: true, yearsExp: 5 },
  { id: '3', name: 'Елена Смирнова', specialty: 'Визажист', city: 'Москва, Тверская', rating: 4.8, reviews: 247, price: 5000, featured: true, nextSlot: null, verified: false, yearsExp: 10 },
  { id: '4', name: 'Дарья Иванова', specialty: 'Массажист', city: 'Москва, Хамовники', rating: 4.9, reviews: 156, price: 4000, featured: false, nextSlot: 'Сегодня, 18:30', verified: true, yearsExp: 6 },
  { id: '5', name: 'Ольга Петрова', specialty: 'Бровист', city: 'Москва, Сокол', rating: 4.7, reviews: 98, price: 2000, featured: false, nextSlot: null, verified: false, yearsExp: 3 },
  { id: '6', name: 'Алиса Романова', specialty: 'Стилист', city: 'Москва, Чистые пруды', rating: 5.0, reviews: 403, price: 6000, featured: false, nextSlot: 'Сегодня, 12:00', verified: true, yearsExp: 12 },
  { id: '7', name: 'Кристина Лебедева', specialty: 'Косметолог', city: 'Москва, Пресня', rating: 4.6, reviews: 67, price: 3000, featured: false, nextSlot: 'Завтра, 14:00', verified: false, yearsExp: 2 },
  { id: '8', name: 'София Медведева', specialty: 'Парикмахер', city: 'Москва, Замоскворечье', rating: 4.8, reviews: 221, price: 2800, featured: false, nextSlot: null, verified: true, yearsExp: 7 },
  { id: '9', name: 'Виктория Новикова', specialty: 'Колорист', city: 'Москва, Басманный', rating: 4.5, reviews: 54, price: 3200, featured: false, nextSlot: 'Сегодня, 16:00', verified: false, yearsExp: 4 },
]

const CATEGORIES = [
  { value: 'HAIR', label: 'Волосы', icon: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z' },
  { value: 'NAILS', label: 'Ногти', icon: '' },
  { value: 'MAKEUP', label: 'Макияж', icon: '' },
  { value: 'BROWS', label: 'Брови и ресницы', icon: '' },
  { value: 'MASSAGE', label: 'Массаж', icon: '' },
  { value: 'SKINCARE', label: 'Уход за кожей', icon: '' },
  { value: 'HAIR_REMOVAL', label: 'Депиляция', icon: '' },
  { value: 'OTHER', label: 'Другое', icon: '' },
]

const SORTS = [
  { value: 'DEFAULT', label: 'Лучшие' },
  { value: 'RATING', label: 'По рейтингу' },
  { value: 'POPULAR', label: 'Популярные' },
  { value: 'NEWEST', label: 'Новые' },
  { value: 'PRICE_ASC', label: 'Сначала дешёвые' },
  { value: 'PRICE_DESC', label: 'Сначала дорогие' },
]

const HERO_GRADIENTS = [
  'linear-gradient(145deg, #7C3AED 0%, #A78BFA 50%, #E8DEFF 100%)',
  'linear-gradient(145deg, #1A1625 0%, #4B3A6E 50%, #7C3AED 100%)',
  'linear-gradient(145deg, #D4AF37 0%, #F0D78C 50%, #FBF7EE 100%)',
  'linear-gradient(145deg, #6D28D9 0%, #9F7AEA 50%, #C084FC 100%)',
  'linear-gradient(145deg, #7C3AED 0%, #4B3A6E 40%, #D4AF37 100%)',
  'linear-gradient(145deg, #A78BFA 0%, #7C3AED 50%, #1A1625 100%)',
  'linear-gradient(145deg, #9F7AEA 0%, #D4AF37 50%, #FBF7EE 100%)',
  'linear-gradient(145deg, #4B3A6E 0%, #7C3AED 50%, #A78BFA 100%)',
  'linear-gradient(145deg, #C084FC 0%, #7C3AED 50%, #4B3A6E 100%)',
]

const POPULAR_SEARCHES = ['Балаяж', 'Маникюр', 'Массаж лица', 'Стрижка каре', 'Ламинирование']

/* ── Helpers ──────────────────────────────────────────────────────── */

function initials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

function useCountUp(target: number, duration = 1200): number {
  const [count, setCount] = useState(0)
  const prev = useRef(0)
  useEffect(() => {
    if (target <= 0 || target === prev.current) return
    prev.current = target
    const start = performance.now()
    let frame: number
    function tick(now: number) {
      const p = Math.min((now - start) / duration, 1)
      setCount(Math.round((1 - Math.pow(1 - p, 3)) * target))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])
  return count
}

function pluralMasters(n: number): string {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'мастер'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'мастера'
  return 'мастеров'
}

/* ── Inline CSS keyframes ─────────────────────────────────────────── */

const fadeUpKeyframes = `
@keyframes qFadeUp {
  from { opacity: 0; transform: translateY(20px); }
  to   { opacity: 1; transform: translateY(0); }
}
@keyframes qShimmer {
  0%   { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
@keyframes qFloat {
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(-6px); }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
`

/* ── Component ────────────────────────────────────────────────────── */

export default function MastersSearchConcept() {
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [activeSort, setActiveSort] = useState('DEFAULT')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [minRating, setMinRating] = useState(false)
  const [availableToday, setAvailableToday] = useState(false)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const masterCount = useCountUp(MASTERS.length)

  const featured = useMemo(() => MASTERS.filter(m => m.featured), [])
  const filtered = useMemo(() => {
    let list = MASTERS.filter(m => !m.featured)
    if (activeCategory) list = list.filter(() => true) // mock filter
    if (minRating) list = list.filter(m => m.rating >= 4)
    if (availableToday) list = list.filter(m => m.nextSlot?.includes('Сегодня'))
    return list
  }, [activeCategory, minRating, availableToday])

  const hasActiveFilters = activeCategory || minRating || availableToday || priceMin || priceMax || activeSort !== 'DEFAULT'

  const resetFilters = () => {
    setActiveSort('DEFAULT')
    setActiveCategory(null)
    setPriceMin('')
    setPriceMax('')
    setMinRating(false)
    setAvailableToday(false)
  }

  /* ── Filter panel (shared between sidebar and mobile sheet) ── */
  const filterPanel = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Sort */}
      <div>
        <p style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: T.textMuted, marginBottom: 12 }}>
          Сортировка
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {SORTS.map(s => (
            <button key={s.value} onClick={() => setActiveSort(s.value)} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              borderRadius: 9999, padding: '9px 16px',
              fontSize: 13, fontWeight: 500, border: 'none', cursor: 'pointer',
              background: activeSort === s.value ? T.violet : 'transparent',
              color: activeSort === s.value ? T.white : T.textSecondary,
              transition: 'all 0.2s',
              minHeight: 44,
            }}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${T.violetMuted}` }} />

      {/* Categories */}
      <div>
        <p style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: T.textMuted, marginBottom: 12 }}>
          Категория
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {CATEGORIES.map(c => (
            <button key={c.value} onClick={() => setActiveCategory(activeCategory === c.value ? null : c.value)} style={{
              borderRadius: 9999, padding: '9px 16px',
              fontSize: 13, fontWeight: 500, cursor: 'pointer',
              transition: 'all 0.2s', minHeight: 44,
              border: activeCategory === c.value ? `1px solid ${T.violetFocus}` : `1px solid ${T.violetBorder}`,
              background: activeCategory === c.value ? T.violetLight : T.white,
              color: activeCategory === c.value ? T.violet : T.textDeep,
            }}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${T.violetMuted}` }} />

      {/* Price range */}
      <div>
        <p style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: T.textMuted, marginBottom: 12 }}>
          Цена
        </p>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 11, color: T.textMuted, display: 'block', marginBottom: 4 }}>от</label>
            <input
              type="number"
              placeholder="0"
              value={priceMin}
              onChange={e => setPriceMin(e.target.value)}
              style={{
                width: '100%', height: 44, borderRadius: 12,
                border: `1px solid ${T.violetBorder}`, background: T.warmWhite,
                padding: '0 12px', fontSize: 14, fontWeight: 500,
                outline: 'none', fontFamily: "'Inter', sans-serif",
                color: T.dark, transition: 'border-color 0.2s',
              }}
              onFocus={e => e.currentTarget.style.borderColor = T.violetFocus}
              onBlur={e => e.currentTarget.style.borderColor = T.violetBorder}
            />
          </div>
          <span style={{ marginTop: 20, color: T.textMuted }}>—</span>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 11, color: T.textMuted, display: 'block', marginBottom: 4 }}>до</label>
            <input
              type="number"
              placeholder="∞"
              value={priceMax}
              onChange={e => setPriceMax(e.target.value)}
              style={{
                width: '100%', height: 44, borderRadius: 12,
                border: `1px solid ${T.violetBorder}`, background: T.warmWhite,
                padding: '0 12px', fontSize: 14, fontWeight: 500,
                outline: 'none', fontFamily: "'Inter', sans-serif",
                color: T.dark, transition: 'border-color 0.2s',
              }}
              onFocus={e => e.currentTarget.style.borderColor = T.violetFocus}
              onBlur={e => e.currentTarget.style.borderColor = T.violetBorder}
            />
          </div>
          <span style={{ marginTop: 20, fontSize: 13, color: T.textMuted }}>₽</span>
        </div>
      </div>

      <div style={{ borderTop: `1px solid ${T.violetMuted}` }} />

      {/* Quick toggles */}
      <div>
        <p style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: T.textMuted, marginBottom: 12 }}>
          Фильтры
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button onClick={() => setMinRating(!minRating)} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            borderRadius: 9999, padding: '9px 16px', fontSize: 13, fontWeight: 500,
            cursor: 'pointer', transition: 'all 0.2s', minHeight: 44,
            border: minRating ? `1px solid ${T.goldBorder}` : `1px solid ${T.violetBorder}`,
            background: minRating ? T.goldLight : T.white,
            color: minRating ? T.goldText : T.textSecondary,
          }}>
            4+
            <svg width="13" height="13" viewBox="0 0 14 14" fill={T.gold}>
              <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
            </svg>
          </button>
          <button onClick={() => setAvailableToday(!availableToday)} style={{
            borderRadius: 9999, padding: '9px 16px', fontSize: 13, fontWeight: 500,
            cursor: 'pointer', transition: 'all 0.2s', minHeight: 44,
            border: availableToday ? `1px solid ${T.violetFocus}` : `1px solid ${T.violetBorder}`,
            background: availableToday ? T.violetLight : T.white,
            color: availableToday ? T.violet : T.textSecondary,
          }}>
            Сегодня
          </button>
        </div>
      </div>

      {/* Reset */}
      {hasActiveFilters && (
        <button onClick={resetFilters} style={{
          fontSize: 13, fontWeight: 500, color: T.textMuted,
          background: 'none', border: 'none', cursor: 'pointer',
          padding: '8px 0', textAlign: 'left',
          transition: 'color 0.2s',
        }}
          onMouseEnter={e => e.currentTarget.style.color = T.violet}
          onMouseLeave={e => e.currentTarget.style.color = T.textMuted}
        >
          Сбросить фильтры
        </button>
      )}
    </div>
  )

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: fadeUpKeyframes }} />
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Inter:wght@400;500;600;700&display=swap"
        rel="stylesheet"
      />

      <div style={{ fontFamily: "'Inter', sans-serif", background: T.warmWhite, color: T.dark, minHeight: '100vh' }}>

        {/* ═══════════════════════════════════════════════════════════════
            HERO — Ambient gradient, glass search bar (homepage pattern)
            ═══════════════════════════════════════════════════════════════ */}
        <section style={{ position: 'relative', overflow: 'hidden', paddingTop: 48, paddingBottom: 40 }}>
          {/* Ambient gradient — 50% intensity of homepage */}
          <div style={{
            position: 'absolute', inset: 0,
            background: `
              radial-gradient(ellipse 120% 80% at 20% 0%, rgba(124, 58, 237, 0.06) 0%, transparent 60%),
              radial-gradient(ellipse 100% 70% at 80% 0%, rgba(212, 175, 55, 0.04) 0%, transparent 50%),
              radial-gradient(ellipse 140% 60% at 50% 0%, rgba(192, 132, 252, 0.07) 0%, transparent 50%),
              linear-gradient(180deg, ${T.violetLight} 0%, ${T.warmWhite} 100%)
            `,
            opacity: 0.5,
          }} />
          {/* Decorative blobs */}
          <div style={{
            position: 'absolute', left: -80, top: -80, width: 288, height: 288,
            borderRadius: '50%', opacity: 0.1, filter: 'blur(60px)',
            background: `radial-gradient(circle, ${T.violet} 0%, transparent 70%)`,
          }} />
          <div style={{
            position: 'absolute', right: -64, top: 32, width: 240, height: 240,
            borderRadius: '50%', opacity: 0.07, filter: 'blur(50px)',
            background: `radial-gradient(circle, ${T.gold} 0%, transparent 70%)`,
          }} />

          <div style={{ position: 'relative', zIndex: 10, maxWidth: 1280, margin: '0 auto', padding: '0 20px' }}>
            {/* Title row */}
            <div style={{ marginBottom: 28, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
              <div>
                <h1 style={{
                  fontFamily: "'Lora', serif", fontSize: 40, fontWeight: 600,
                  lineHeight: 1.08, letterSpacing: '-0.02em',
                  animation: 'qFadeUp 0.6s ease-out both',
                }}>
                  Мастера{' '}
                  <span style={{
                    background: `linear-gradient(90deg, ${T.violet} 0%, ${T.gold} 100%)`,
                    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                  }}>
                    в Москве
                  </span>
                </h1>
                <p style={{
                  marginTop: 10, fontSize: 15, color: T.textSecondary,
                  animation: 'qFadeUp 0.6s ease-out 0.1s both',
                }}>
                  <span style={{
                    fontFamily: "'Lora', serif", fontSize: 20, fontWeight: 600,
                    color: T.violet, fontVariantNumeric: 'tabular-nums',
                  }}>{masterCount}</span>{' '}
                  {pluralMasters(MASTERS.length)} доступны сейчас
                </p>
              </div>

              {/* View mode toggle */}
              <div style={{ display: 'flex', gap: 4, animation: 'qFadeUp 0.6s ease-out 0.2s both' }}>
                <button aria-label="Показать список" style={{
                  width: 44, height: 44, borderRadius: 12, cursor: 'pointer',
                  border: `1px solid ${T.violetBorder}`, background: T.white,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: T.violet, transition: 'all 0.2s',
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                    <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
                  </svg>
                </button>
                <button aria-label="Показать карту" style={{
                  width: 44, height: 44, borderRadius: 12, cursor: 'pointer',
                  border: `1px solid ${T.violetBorder}`, background: 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: T.textSecondary, transition: 'all 0.2s',
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z" /><path d="M8 2v16M16 6v16" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Glass search bar */}
            <div style={{
              animation: 'qFadeUp 0.6s ease-out 0.15s both',
              borderRadius: 24, padding: 8,
              border: searchFocused ? `1px solid rgba(124, 58, 237, 0.2)` : `1px solid rgba(255,255,255,0.4)`,
              background: 'rgba(255, 255, 255, 0.75)',
              backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
              boxShadow: searchFocused
                ? '0 0 0 3px rgba(124, 58, 237, 0.06), 0 8px 32px rgba(0,0,0,0.08)'
                : '0 4px 24px rgba(0,0,0,0.06)',
              transition: 'all 0.5s',
              maxWidth: 800,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderRadius: 16, padding: '8px 20px' }}>
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" style={{
                  flexShrink: 0, color: searchFocused ? T.violet : T.textMuted,
                  transition: 'color 0.3s',
                }}>
                  <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M12 12L16 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <input
                  type="text"
                  placeholder="Стрижка, маникюр, массаж..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  aria-label="Поиск мастеров"
                  style={{
                    flex: 1, border: 'none', outline: 'none', background: 'transparent',
                    fontSize: 15, fontWeight: 500, color: T.dark,
                    fontFamily: "'Inter', sans-serif", minHeight: 44,
                  }}
                />
                <button style={{
                  flexShrink: 0, borderRadius: 16, background: T.violet,
                  color: T.white, border: 'none', padding: '12px 32px',
                  fontSize: 14, fontWeight: 700, cursor: 'pointer',
                  transition: 'all 0.2s', minHeight: 44,
                }}
                  onMouseEnter={e => e.currentTarget.style.background = T.violetHover}
                  onMouseLeave={e => e.currentTarget.style.background = T.violet}
                >
                  Найти
                </button>
              </div>

              {/* Popular searches — Marketplace suggestion pattern */}
              {searchFocused && (
                <div style={{
                  padding: '8px 20px 12px', display: 'flex', gap: 8, flexWrap: 'wrap',
                }}>
                  <span style={{ fontSize: 12, color: T.textMuted, alignSelf: 'center' }}>Популярное:</span>
                  {POPULAR_SEARCHES.map(q => (
                    <button key={q} onClick={() => setSearchQuery(q)} style={{
                      borderRadius: 9999, padding: '4px 12px', fontSize: 12, fontWeight: 500,
                      border: `1px solid ${T.violetBorder}`, background: T.warmWhite,
                      color: T.textDeep, cursor: 'pointer', transition: 'all 0.15s',
                    }}
                      onMouseEnter={e => { e.currentTarget.style.background = T.violetLight; e.currentTarget.style.borderColor = T.violetFocus }}
                      onMouseLeave={e => { e.currentTarget.style.background = T.warmWhite; e.currentTarget.style.borderColor = T.violetBorder }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            CATEGORY CHIPS — Horizontal scroll
            ═══════════════════════════════════════════════════════════════ */}
        <section style={{ maxWidth: 1280, margin: '0 auto', padding: '0 20px' }}>
          <div style={{
            display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 8,
            scrollSnapType: 'x mandatory',
            WebkitOverflowScrolling: 'touch',
          }}>
            {CATEGORIES.map(c => (
              <button
                key={c.value}
                onClick={() => setActiveCategory(activeCategory === c.value ? null : c.value)}
                style={{
                  flexShrink: 0, scrollSnapAlign: 'start',
                  borderRadius: 9999, padding: '10px 20px',
                  fontSize: 14, fontWeight: 500, cursor: 'pointer',
                  transition: 'all 0.2s', whiteSpace: 'nowrap', minHeight: 44,
                  border: activeCategory === c.value ? `1px solid ${T.violetFocus}` : `1px solid ${T.violetBorder}`,
                  background: activeCategory === c.value ? T.violetLight : T.white,
                  color: activeCategory === c.value ? T.violet : T.textDeep,
                  boxShadow: activeCategory === c.value ? `0 0 0 3px rgba(124, 58, 237, 0.06)` : 'none',
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            FEATURED RAIL — Gold-accented horizontal scroll
            ═══════════════════════════════════════════════════════════════ */}
        <section style={{ marginTop: 32 }}>
          <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 20px' }}>
            <div style={{ display: 'flex', alignItems: 'end', gap: 12, marginBottom: 16 }}>
              <h2 style={{ fontFamily: "'Lora', serif", fontSize: 22, fontWeight: 600 }}>
                Рекомендуемые
              </h2>
              <div style={{
                flex: 1, height: 2, borderRadius: 1, opacity: 0.3,
                background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`,
                marginBottom: 4,
              }} />
            </div>
          </div>

          <div style={{
            display: 'flex', gap: 16, overflowX: 'auto', padding: '0 20px 16px',
            scrollSnapType: 'x mandatory',
            WebkitOverflowScrolling: 'touch',
          }}>
            {featured.map((m, i) => (
              <article key={m.id} style={{
                minWidth: 300, maxWidth: 340, flexShrink: 0, scrollSnapAlign: 'start',
                borderRadius: 20, overflow: 'hidden', cursor: 'pointer',
                boxShadow: '0 8px 28px rgba(212, 175, 55, 0.1)',
                outline: `1px solid rgba(212, 175, 55, 0.2)`,
                transition: 'all 0.35s',
                animation: `qFadeUp 0.5s ease-out ${i * 0.08}s both`,
              }}
                onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 12px 36px rgba(212, 175, 55, 0.18)'; e.currentTarget.style.transform = 'translateY(-2px)' }}
                onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 8px 28px rgba(212, 175, 55, 0.1)'; e.currentTarget.style.transform = 'translateY(0)' }}
              >
                {/* Gold accent line */}
                <div style={{ height: 2, background: `linear-gradient(90deg, ${T.violet}, ${T.gold})` }} />

                {/* Photo area */}
                <div style={{
                  aspectRatio: '3/2', position: 'relative', overflow: 'hidden',
                  background: HERO_GRADIENTS[i % HERO_GRADIENTS.length],
                }}>
                  <div style={{
                    position: 'absolute', inset: 0,
                    background: 'linear-gradient(to top, rgba(26,22,37,0.55) 0%, transparent 60%)',
                  }} />
                  {/* Initials watermark */}
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontFamily: "'Lora', serif", fontSize: 56, fontWeight: 700, color: 'rgba(255,255,255,0.12)' }}>
                      {initials(m.name)}
                    </span>
                  </div>

                  {/* Glass rating */}
                  <div style={{
                    position: 'absolute', bottom: 12, left: 12,
                    display: 'flex', alignItems: 'center', gap: 6,
                    borderRadius: 9999, padding: '6px 12px',
                    background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(16px)',
                  }}>
                    <svg width="12" height="12" viewBox="0 0 14 14" fill={T.gold}>
                      <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
                    </svg>
                    <span style={{ fontSize: 13, fontWeight: 700, color: T.white }}>{m.rating}</span>
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>({m.reviews})</span>
                  </div>

                  {/* Verified badge */}
                  {m.verified && (
                    <div style={{
                      position: 'absolute', top: 12, right: 12,
                      width: 28, height: 28, borderRadius: 8,
                      background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(16px)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.white} strokeWidth="2.5" strokeLinecap="round">
                        <path d="M9 12l2 2 4-4" />
                      </svg>
                    </div>
                  )}

                  {/* Name overlay */}
                  <div style={{ position: 'absolute', bottom: 12, right: 12, textAlign: 'right', maxWidth: '60%' }}>
                    <span style={{
                      fontFamily: "'Lora', serif", fontSize: 17, fontWeight: 600,
                      color: T.white, textShadow: '0 1px 3px rgba(0,0,0,0.3)',
                    }}>{m.name}</span>
                  </div>
                </div>

                {/* Info placard */}
                <div style={{
                  background: T.white, padding: '14px 16px',
                  boxShadow: 'inset 0 8px 20px -12px rgba(212, 175, 55, 0.06)',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                      <span style={{ fontWeight: 500, color: T.violet }}>{m.specialty}</span>
                      <span style={{ color: T.violetBorder }}>·</span>
                      <span style={{ color: T.textMuted }}>{m.yearsExp} лет</span>
                    </div>
                    {m.nextSlot && (
                      <span style={{ fontSize: 12, color: T.success, fontWeight: 500 }}>
                        {m.nextSlot}
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            MAIN: Sidebar + Grid
            ═══════════════════════════════════════════════════════════════ */}
        <div style={{ maxWidth: 1280, margin: '32px auto 0', padding: '0 20px', display: 'flex', gap: 32 }}>

          {/* ── Desktop sidebar ── */}
          <aside style={{
            width: 256, flexShrink: 0,
            position: 'sticky', top: 24, alignSelf: 'flex-start',
            maxHeight: 'calc(100vh - 3rem)', overflowY: 'auto',
            display: 'block',
          }}
            className="desktop-sidebar"
          >
            {filterPanel}
          </aside>

          {/* ── Grid content ── */}
          <main style={{ flex: 1, minWidth: 0, paddingBottom: 80 }}>
            {/* Active filters strip + mobile filter button */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontFamily: "'Lora', serif", fontSize: 20, fontWeight: 600 }}>
                Все мастера
                <span style={{ fontSize: 14, fontWeight: 400, color: T.textMuted, marginLeft: 8 }}>
                  {filtered.length}
                </span>
              </h2>

              {/* Mobile filter toggle */}
              <button
                onClick={() => setMobileFiltersOpen(true)}
                aria-label="Открыть фильтры"
                className="mobile-filter-btn"
                style={{
                  display: 'none', /* shown via CSS media query */
                  width: 44, height: 44, borderRadius: 12,
                  border: `1px solid ${T.violetBorder}`, background: T.white,
                  alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', color: T.textSecondary,
                  position: 'relative',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="4" y1="6" x2="20" y2="6" /><line x1="8" y1="12" x2="20" y2="12" />
                  <line x1="12" y1="18" x2="20" y2="18" />
                </svg>
                {hasActiveFilters && (
                  <div style={{
                    position: 'absolute', top: -4, right: -4,
                    width: 10, height: 10, borderRadius: '50%',
                    background: T.violet, border: `2px solid ${T.white}`,
                  }} />
                )}
              </button>
            </div>

            {/* Masters grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 20,
            }}>
              {filtered.map((m, i) => (
                <article key={m.id} style={{
                  borderRadius: 20, overflow: 'hidden', cursor: 'pointer',
                  border: `1px solid ${T.violetMuted}`, background: T.white,
                  boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                  transition: 'all 0.35s',
                  animation: `qFadeUp 0.4s ease-out ${i * 0.05}s both`,
                }}
                  onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 8px 24px rgba(124, 58, 237, 0.1)'; e.currentTarget.style.transform = 'translateY(-3px)' }}
                  onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)'; e.currentTarget.style.transform = 'translateY(0)' }}
                >
                  {/* Photo */}
                  <div style={{
                    aspectRatio: '4/3', position: 'relative', overflow: 'hidden',
                    background: HERO_GRADIENTS[(i + 3) % HERO_GRADIENTS.length],
                  }}>
                    <div style={{
                      position: 'absolute', inset: 0,
                      background: 'linear-gradient(to top, rgba(0,0,0,0.35) 0%, transparent 50%)',
                    }} />
                    {/* Initials */}
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{
                        fontFamily: "'Lora', serif", fontSize: 48, fontWeight: 700,
                        color: 'rgba(255,255,255,0.15)',
                      }}>{initials(m.name)}</span>
                    </div>

                    {/* Glass rating */}
                    <div style={{
                      position: 'absolute', bottom: 12, left: 12,
                      display: 'flex', alignItems: 'center', gap: 5,
                      borderRadius: 9999, padding: '5px 10px',
                      background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(16px)',
                    }}>
                      <svg width="12" height="12" viewBox="0 0 14 14" fill={T.gold}>
                        <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
                      </svg>
                      <span style={{ fontSize: 13, fontWeight: 700, color: T.white }}>{m.rating}</span>
                      <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>({m.reviews})</span>
                    </div>

                    {/* Verified */}
                    {m.verified && (
                      <div style={{
                        position: 'absolute', top: 12, right: 12,
                        display: 'flex', alignItems: 'center', gap: 4,
                        borderRadius: 9999, padding: '4px 10px',
                        background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(12px)',
                        fontSize: 11, fontWeight: 600, color: T.white,
                      }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                          <path d="M9 12l2 2 4-4" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div style={{ padding: 20 }}>
                    <h3 style={{
                      fontFamily: "'Lora', serif", fontSize: 17, fontWeight: 600,
                      color: T.dark, lineHeight: 1.2,
                    }}>{m.name}</h3>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 500, color: T.violet }}>{m.specialty}</span>
                      <span style={{ color: T.violetBorder }}>·</span>
                      <span style={{ fontSize: 13, color: T.textMuted }}>{m.city.split(',')[0]}</span>
                    </div>

                    {m.nextSlot && (
                      <p style={{
                        marginTop: 10, display: 'flex', alignItems: 'center', gap: 6,
                        fontSize: 12, color: T.success, fontWeight: 500,
                      }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                        </svg>
                        {m.nextSlot}
                      </p>
                    )}

                    <div style={{
                      marginTop: 16, display: 'flex', justifyContent: 'space-between',
                      alignItems: 'center', gap: 12,
                    }}>
                      <span style={{
                        fontFamily: "'Lora', serif", fontSize: 15, fontWeight: 600,
                        color: T.dark, fontVariantNumeric: 'tabular-nums',
                      }}>
                        от {m.price.toLocaleString('ru-RU')} ₽
                      </span>
                      <button style={{
                        borderRadius: 9999, background: T.violet, color: T.white,
                        border: 'none', padding: '9px 20px', fontSize: 13, fontWeight: 700,
                        cursor: 'pointer', transition: 'all 0.2s', minHeight: 44,
                      }}
                        onMouseEnter={e => e.currentTarget.style.background = T.violetHover}
                        onMouseLeave={e => e.currentTarget.style.background = T.violet}
                      >
                        Записаться
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* ═══ EMPTY STATE ═══ */}
            {filtered.length === 0 && (
              <div style={{
                marginTop: 40, position: 'relative',
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                padding: '80px 20px', textAlign: 'center',
              }}>
                <div style={{
                  position: 'absolute', left: '50%', top: '50%',
                  transform: 'translate(-65%, -55%)',
                  width: 200, height: 200, borderRadius: '50%',
                  opacity: 0.08, filter: 'blur(60px)',
                  background: T.violet,
                }} />
                <div style={{
                  position: 'absolute', left: '50%', top: '50%',
                  transform: 'translate(-30%, -45%)',
                  width: 160, height: 160, borderRadius: '50%',
                  opacity: 0.06, filter: 'blur(50px)',
                  background: T.gold,
                }} />

                <div style={{
                  position: 'relative', width: 80, height: 80, borderRadius: '50%',
                  background: T.violetLight, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 4px 24px rgba(124, 58, 237, 0.08)',
                  animation: 'qFloat 3s ease-in-out infinite',
                }}>
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={T.violet} strokeWidth="1.5" strokeLinecap="round">
                    <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
                  </svg>
                </div>

                <h3 style={{
                  fontFamily: "'Lora', serif", fontSize: 22, fontWeight: 600,
                  marginTop: 32, color: T.dark,
                }}>
                  Ничего не найдено
                </h3>
                <p style={{ fontSize: 15, color: T.textSecondary, marginTop: 12, maxWidth: 320, lineHeight: 1.6 }}>
                  Попробуйте изменить фильтры или поискать в другой категории
                </p>
                <button onClick={resetFilters} style={{
                  marginTop: 24, borderRadius: 9999, background: T.violet,
                  color: T.white, border: 'none', padding: '12px 28px',
                  fontSize: 14, fontWeight: 700, cursor: 'pointer',
                  transition: 'all 0.2s', minHeight: 44,
                }}>
                  Сбросить фильтры
                </button>
              </div>
            )}

            {/* ═══ TRUST STRIP — at bottom of grid ═══ */}
            {filtered.length > 0 && (
              <div style={{
                marginTop: 48, display: 'flex', gap: 16, flexWrap: 'wrap',
                justifyContent: 'center',
              }}>
                {[
                  { icon: 'M9 12l2 2 4-4M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01z', label: 'Проверенные мастера' },
                  { icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', label: 'Безопасная оплата' },
                  { icon: 'M3 21h18M3 10h18M3 7l9-4 9 4M4 10v11M20 10v11', label: 'Гарантия качества' },
                ].map(item => (
                  <div key={item.label} style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '10px 16px', borderRadius: 12,
                    background: T.violetLight,
                  }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.violet} strokeWidth="1.5" strokeLinecap="round">
                      <path d={item.icon} />
                    </svg>
                    <span style={{ fontSize: 13, fontWeight: 500, color: T.textDeep }}>{item.label}</span>
                  </div>
                ))}
              </div>
            )}
          </main>
        </div>

        {/* ═══════════════════════════════════════════════════════════════
            MOBILE FILTERS — Bottom sheet overlay
            ═══════════════════════════════════════════════════════════════ */}
        {mobileFiltersOpen && (
          <div style={{ position: 'fixed', inset: 0, zIndex: 100 }}>
            {/* Scrim */}
            <div
              onClick={() => setMobileFiltersOpen(false)}
              style={{
                position: 'absolute', inset: 0,
                background: 'rgba(26, 22, 37, 0.5)', backdropFilter: 'blur(4px)',
              }}
            />
            {/* Sheet */}
            <div style={{
              position: 'absolute', bottom: 0, left: 0, right: 0,
              maxHeight: '85vh', overflowY: 'auto',
              background: T.warmWhite, borderRadius: '24px 24px 0 0',
              padding: '20px 20px calc(20px + env(safe-area-inset-bottom))',
              boxShadow: '0 -8px 40px rgba(0,0,0,0.12)',
            }}>
              {/* Drag handle */}
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
                <div style={{ width: 36, height: 4, borderRadius: 2, background: T.violetBorder }} />
              </div>

              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <h3 style={{ fontFamily: "'Lora', serif", fontSize: 18, fontWeight: 600 }}>
                  Фильтры
                </h3>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Закрыть фильтры"
                  style={{
                    width: 44, height: 44, borderRadius: 12,
                    border: 'none', background: T.violetLight,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={T.textSecondary} strokeWidth="2" strokeLinecap="round">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {filterPanel}

              {/* Apply button */}
              <div style={{ marginTop: 24 }}>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  style={{
                    width: '100%', borderRadius: 9999,
                    background: T.violet, color: T.white, border: 'none',
                    padding: '14px 0', fontSize: 15, fontWeight: 700,
                    cursor: 'pointer', minHeight: 48,
                    boxShadow: '0 4px 16px rgba(124, 58, 237, 0.25)',
                  }}
                >
                  Показать результаты
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════
            FOOTER — Lightweight
            ═══════════════════════════════════════════════════════════════ */}
        <footer style={{
          marginTop: 64, padding: '40px 20px', background: T.footerSurface,
          borderTop: `1px solid ${T.violetMuted}`,
        }}>
          <div style={{ maxWidth: 1280, margin: '0 auto', textAlign: 'center' }}>
            <p style={{
              fontFamily: "'Lora', serif", fontSize: 18, fontWeight: 600,
            }}>
              <span style={{
                background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`,
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}>Qleex</span>
            </p>
            <p style={{ fontSize: 13, color: T.textMuted, marginTop: 8 }}>
              Платформа бьюти-букинга
            </p>
          </div>
        </footer>
      </div>

      {/* ═══ Responsive CSS ═══ */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media (max-width: 768px) {
          .desktop-sidebar { display: none !important; }
          .mobile-filter-btn { display: flex !important; }
        }
        @media (min-width: 769px) {
          .mobile-filter-btn { display: none !important; }
        }
      `}} />
    </>
  )
}
