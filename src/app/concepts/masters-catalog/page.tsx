/* eslint-disable */
/*
 * ============================================================================
 * CONCEPT: Masters Catalog — Qleex Beauty Booking
 * ============================================================================
 * Aesthetic: Editorial Luxury Marketplace
 * Typography: Lora (display) + Inter (body) — luxury editorial
 * Palette: Violet #7C3AED + Gold #D4AF37 on Warm White #FAFAF8
 * Pattern: Hero Search → Categories → Featured Rail → Sidebar+Grid
 * UX: 44px touch targets, 4.5:1 contrast, responsive 375px–1440px
 * ============================================================================
 */

'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

/* ── Tokens ──────────────────────────────────────────────────────── */

const T = {
  violet: '#7C3AED',
  violetHover: '#6D28D9',
  violetDeep: '#4B3A6E',
  gold: '#D4AF37',
  goldHover: '#C5A030',
  dark: '#1A1625',
  warmWhite: '#FAFAF8',
  white: '#FFFFFF',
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
}

/* ── Mock data ───────────────────────────────────────────────────── */

const MASTERS = [
  { id: '1', name: 'Анна Волкова', specialty: 'Колорист', city: 'Москва, Патриаршие', rating: 4.9, reviews: 312, price: 3500, featured: true, nextSlot: 'Сегодня, 15:00', verified: true },
  { id: '2', name: 'Мария Козлова', specialty: 'Nail-мастер', city: 'Москва, Арбат', rating: 5.0, reviews: 189, price: 2500, featured: true, nextSlot: 'Завтра, 10:00', verified: true },
  { id: '3', name: 'Елена Смирнова', specialty: 'Визажист', city: 'Москва, Тверская', rating: 4.8, reviews: 247, price: 5000, featured: true, nextSlot: null, verified: false },
  { id: '4', name: 'Дарья Иванова', specialty: 'Массажист', city: 'Москва, Хамовники', rating: 4.9, reviews: 156, price: 4000, featured: false, nextSlot: 'Сегодня, 18:30', verified: true },
  { id: '5', name: 'Ольга Петрова', specialty: 'Бровист', city: 'Москва, Сокол', rating: 4.7, reviews: 98, price: 2000, featured: false, nextSlot: null, verified: false },
  { id: '6', name: 'Алиса Романова', specialty: 'Стилист', city: 'Москва, Чистые пруды', rating: 5.0, reviews: 403, price: 6000, featured: false, nextSlot: 'Сегодня, 12:00', verified: true },
  { id: '7', name: 'Кристина Лебедева', specialty: 'Косметолог', city: 'Москва, Пресня', rating: 4.6, reviews: 67, price: 3000, featured: false, nextSlot: 'Завтра, 14:00', verified: false },
  { id: '8', name: 'София Медведева', specialty: 'Парикмахер', city: 'Москва, Замоскворечье', rating: 4.8, reviews: 221, price: 2800, featured: false, nextSlot: null, verified: true },
  { id: '9', name: 'Виктория Новикова', specialty: 'Визажист', city: 'Москва, Арбат', rating: 4.9, reviews: 178, price: 4500, featured: false, nextSlot: 'Сегодня, 16:00', verified: true },
  { id: '10', name: 'Полина Соколова', specialty: 'Колорист', city: 'Москва, Пресня', rating: 4.5, reviews: 54, price: 3200, featured: false, nextSlot: null, verified: false },
]

const CATEGORIES = [
  { label: 'Волосы', icon: '✂' },
  { label: 'Ногти', icon: '💅' },
  { label: 'Макияж', icon: '💄' },
  { label: 'Брови и ресницы', icon: '👁' },
  { label: 'Массаж', icon: '🤲' },
  { label: 'Уход за кожей', icon: '✨' },
  { label: 'Депиляция', icon: '🌸' },
]

const SORTS = ['Лучшие', 'По рейтингу', 'Популярные', 'Новые']

const GRADIENTS = [
  'linear-gradient(145deg, #7C3AED 0%, #A78BFA 50%, #E8DEFF 100%)',
  'linear-gradient(145deg, #1A1625 0%, #4B3A6E 50%, #7C3AED 100%)',
  'linear-gradient(145deg, #D4AF37 0%, #F0D78C 50%, #FBF7EE 100%)',
  'linear-gradient(145deg, #6D28D9 0%, #9F7AEA 50%, #C084FC 100%)',
  'linear-gradient(145deg, #7C3AED 0%, #4B3A6E 40%, #D4AF37 100%)',
  'linear-gradient(145deg, #A78BFA 0%, #7C3AED 50%, #1A1625 100%)',
  'linear-gradient(145deg, #9F7AEA 0%, #6D28D9 50%, #4B3A6E 100%)',
]

/* ── Helpers ──────────────────────────────────────────────────────── */

function initials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

/* ── useMediaQuery hook ──────────────────────────────────────────── */

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false)
  useEffect(() => {
    const mql = window.matchMedia(query)
    setMatches(mql.matches)
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches)
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [query])
  return matches
}

/* ── Star component ──────────────────────────────────────────────── */

function GoldStar({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill={T.gold}>
      <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
    </svg>
  )
}

/* ── Component ───────────────────────────────────────────────────── */

export default function MastersCatalogConcept() {
  const [searchFocused, setSearchFocused] = useState(false)
  const [searchValue, setSearchValue] = useState('')
  const [activeSort, setActiveSort] = useState('Лучшие')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [hoveredCard, setHoveredCard] = useState<string | null>(null)
  const [hoveredFeatured, setHoveredFeatured] = useState<string | null>(null)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const featuredRef = useRef<HTMLDivElement>(null)

  const isDesktop = useMediaQuery('(min-width: 900px)')

  useEffect(() => { setMounted(true) }, [])

  const featured = MASTERS.filter(m => m.featured)
  const grid = MASTERS.filter(m => !m.featured)

  const scrollFeatured = useCallback((dir: 'left' | 'right') => {
    if (!featuredRef.current) return
    const amount = 340
    featuredRef.current.scrollBy({ left: dir === 'left' ? -amount : amount, behavior: 'smooth' })
  }, [])

  /* ── Sidebar content (shared between desktop sidebar & mobile drawer) ── */
  const filterContent = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      {/* Sort */}
      <div>
        <p style={{
          fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const,
          letterSpacing: '0.1em', color: T.textMuted, marginBottom: 14,
          fontFamily: "'Inter', sans-serif",
        }}>Сортировка</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {SORTS.map(s => (
            <button key={s} onClick={() => setActiveSort(s)} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              borderRadius: 12, padding: '10px 14px',
              fontSize: 14, fontWeight: 500, border: 'none', cursor: 'pointer',
              background: activeSort === s ? T.violet : 'transparent',
              color: activeSort === s ? T.white : T.textSecondary,
              transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
              fontFamily: "'Inter', sans-serif",
            }}>
              {activeSort === s && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
              {s}
            </button>
          ))}
        </div>
      </div>

      <div style={{ height: 1, background: T.violetMuted }} />

      {/* Categories */}
      <div>
        <p style={{
          fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const,
          letterSpacing: '0.1em', color: T.textMuted, marginBottom: 14,
          fontFamily: "'Inter', sans-serif",
        }}>Категория</p>
        <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: 8 }}>
          {CATEGORIES.map(c => (
            <button key={c.label} onClick={() => setActiveCategory(activeCategory === c.label ? null : c.label)} style={{
              borderRadius: 9999,
              padding: '9px 16px', fontSize: 13, fontWeight: 500,
              cursor: 'pointer', transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
              border: activeCategory === c.label ? `1.5px solid ${T.violetFocus}` : `1px solid ${T.violetBorder}`,
              background: activeCategory === c.label ? T.violetLight : T.white,
              color: activeCategory === c.label ? T.violet : T.textDeep,
              fontFamily: "'Inter', sans-serif",
            }}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ height: 1, background: T.violetMuted }} />

      {/* Price range */}
      <div>
        <p style={{
          fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const,
          letterSpacing: '0.1em', color: T.textMuted, marginBottom: 14,
          fontFamily: "'Inter', sans-serif",
        }}>Цена</p>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 11, color: T.textMuted, display: 'block', marginBottom: 6, fontFamily: "'Inter', sans-serif" }}>от</label>
            <input type="number" placeholder="0" style={{
              width: '100%', height: 44, borderRadius: 14,
              border: `1px solid ${T.violetBorder}`, background: T.warmWhite,
              padding: '0 14px', fontSize: 14, fontWeight: 500,
              outline: 'none', fontFamily: "'Inter', sans-serif",
              color: T.dark, boxSizing: 'border-box' as const,
            }} />
          </div>
          <span style={{ marginTop: 22, color: T.textMuted, fontSize: 16 }}>—</span>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 11, color: T.textMuted, display: 'block', marginBottom: 6, fontFamily: "'Inter', sans-serif" }}>до</label>
            <input type="number" placeholder="∞" style={{
              width: '100%', height: 44, borderRadius: 14,
              border: `1px solid ${T.violetBorder}`, background: T.warmWhite,
              padding: '0 14px', fontSize: 14, fontWeight: 500,
              outline: 'none', fontFamily: "'Inter', sans-serif",
              color: T.dark, boxSizing: 'border-box' as const,
            }} />
          </div>
        </div>
      </div>

      <div style={{ height: 1, background: T.violetMuted }} />

      {/* Quick toggles */}
      <div>
        <p style={{
          fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const,
          letterSpacing: '0.1em', color: T.textMuted, marginBottom: 14,
          fontFamily: "'Inter', sans-serif",
        }}>Быстрые фильтры</p>
        <div style={{ display: 'flex', flexWrap: 'wrap' as const, gap: 8 }}>
          <button style={{
            display: 'flex', alignItems: 'center', gap: 6,
            borderRadius: 9999, padding: '9px 16px', fontSize: 13, fontWeight: 600,
            border: `1.5px solid ${T.goldBorder}`, background: T.goldLight, color: T.goldText,
            cursor: 'pointer', fontFamily: "'Inter', sans-serif",
          }}>
            <GoldStar size={13} /> 4.5+
          </button>
          <button style={{
            display: 'flex', alignItems: 'center', gap: 6,
            borderRadius: 9999, padding: '9px 16px', fontSize: 13, fontWeight: 500,
            border: `1px solid ${T.violetBorder}`, background: T.white, color: T.textSecondary,
            cursor: 'pointer', fontFamily: "'Inter', sans-serif",
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
            </svg>
            Сегодня
          </button>
          <button style={{
            display: 'flex', alignItems: 'center', gap: 6,
            borderRadius: 9999, padding: '9px 16px', fontSize: 13, fontWeight: 500,
            border: `1px solid ${T.violetBorder}`, background: T.white, color: T.textSecondary,
            cursor: 'pointer', fontFamily: "'Inter', sans-serif",
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.violet} strokeWidth="2.5" strokeLinecap="round">
              <path d="M9 12l2 2 4-4" /><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01z" />
            </svg>
            Верифицированы
          </button>
        </div>
      </div>
    </div>
  )

  if (!mounted) return null

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Inter:wght@400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      {/* Keyframe animations */}
      <style>{`
        @keyframes qcFadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes qcFloat {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(10px, -15px) scale(1.02); }
          66% { transform: translate(-8px, 8px) scale(0.98); }
        }
        @keyframes qcPulse {
          0%, 100% { opacity: 0.06; }
          50% { opacity: 0.12; }
        }
        @keyframes qcShimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .qc-featured-rail::-webkit-scrollbar { display: none; }
        .qc-featured-rail { scrollbar-width: none; }
        @media (prefers-reduced-motion: reduce) {
          * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
        }
      `}</style>

      <div style={{
        fontFamily: "'Inter', sans-serif",
        background: T.warmWhite,
        color: T.dark,
        minHeight: '100vh',
        overflowX: 'hidden' as const,
      }}>

        {/* ═══ HERO / SEARCH ═══ */}
        <section style={{
          position: 'relative',
          overflow: 'hidden',
          paddingBottom: 36,
          paddingTop: isDesktop ? 56 : 44,
        }}>
          {/* Ambient gradient background */}
          <div style={{
            position: 'absolute', inset: 0,
            background: `
              radial-gradient(ellipse 120% 80% at 20% 0%, rgba(124, 58, 237, 0.07) 0%, transparent 60%),
              radial-gradient(ellipse 100% 70% at 80% 0%, rgba(212, 175, 55, 0.05) 0%, transparent 50%),
              radial-gradient(ellipse 140% 60% at 50% 0%, rgba(192, 132, 252, 0.08) 0%, transparent 50%),
              linear-gradient(180deg, ${T.violetLight} 0%, ${T.warmWhite} 100%)
            `,
          }} />

          {/* Floating blobs */}
          <div style={{
            position: 'absolute', left: -100, top: -100, width: 320, height: 320,
            borderRadius: '50%', filter: 'blur(80px)',
            background: 'radial-gradient(circle, #7C3AED 0%, transparent 70%)',
            animation: 'qcFloat 20s ease-in-out infinite, qcPulse 8s ease-in-out infinite',
          }} />
          <div style={{
            position: 'absolute', right: -60, top: 20, width: 260, height: 260,
            borderRadius: '50%', filter: 'blur(70px)',
            background: 'radial-gradient(circle, #D4AF37 0%, transparent 70%)',
            animation: 'qcFloat 25s ease-in-out infinite reverse, qcPulse 10s ease-in-out infinite 2s',
          }} />
          <div style={{
            position: 'absolute', left: '40%', top: -40, width: 200, height: 200,
            borderRadius: '50%', filter: 'blur(60px)',
            background: 'radial-gradient(circle, #C084FC 0%, transparent 70%)',
            animation: 'qcFloat 18s ease-in-out infinite 3s, qcPulse 12s ease-in-out infinite 4s',
          }} />

          <div style={{
            position: 'relative', zIndex: 10,
            maxWidth: 1280, margin: '0 auto', padding: isDesktop ? '0 32px' : '0 20px',
            animation: 'qcFadeUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}>
            {/* Title + Counter */}
            <div style={{ marginBottom: 28, maxWidth: 800 }}>
              <p style={{
                fontSize: 12, fontWeight: 700, textTransform: 'uppercase' as const,
                letterSpacing: '0.12em', color: T.textMuted,
                marginBottom: 12, fontFamily: "'Inter', sans-serif",
              }}>
                Каталог мастеров
              </p>
              <h1 style={{
                fontFamily: "'Lora', serif", fontSize: isDesktop ? 44 : 34, fontWeight: 600,
                lineHeight: 1.1, letterSpacing: '-0.02em', margin: 0,
              }}>
                Найдите своего{' '}
                <span style={{
                  background: `linear-gradient(135deg, ${T.violet} 0%, ${T.gold} 100%)`,
                  WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}>
                  мастера
                </span>
              </h1>
              <p style={{
                marginTop: 14, fontSize: 15, color: T.textSecondary,
                lineHeight: 1.5, fontFamily: "'Inter', sans-serif",
              }}>
                <span style={{
                  fontFamily: "'Lora', serif", fontSize: 22, fontWeight: 700,
                  color: T.violet, verticalAlign: 'baseline',
                }}>237</span>{' '}
                мастеров красоты в Москве ждут вас
              </p>
            </div>

            {/* Glass search bar */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12,
              borderRadius: 22, padding: '6px 6px 6px 22px',
              border: searchFocused
                ? `1.5px solid rgba(124, 58, 237, 0.25)`
                : '1px solid rgba(255,255,255,0.5)',
              background: 'rgba(255, 255, 255, 0.8)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              boxShadow: searchFocused
                ? `0 0 0 4px rgba(124, 58, 237, 0.06), 0 12px 40px rgba(0,0,0,0.08)`
                : '0 4px 24px rgba(0,0,0,0.05)',
              transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
              maxWidth: 860,
            }}>
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" style={{
                flexShrink: 0, color: searchFocused ? T.violet : T.textMuted,
                transition: 'color 0.3s',
              }}>
                <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5" />
                <path d="M13.5 13.5L17.5 17.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                placeholder="Стрижка, маникюр, массаж..."
                value={searchValue}
                onChange={e => setSearchValue(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                style={{
                  flex: 1, border: 'none', outline: 'none', background: 'transparent',
                  fontSize: 15, fontWeight: 500, color: T.dark,
                  fontFamily: "'Inter', sans-serif",
                  minHeight: 44,
                }}
              />
              <button style={{
                flexShrink: 0, borderRadius: 16,
                background: `linear-gradient(135deg, ${T.violet} 0%, ${T.violetHover} 100%)`,
                color: T.white, border: 'none',
                padding: '13px 32px',
                fontSize: 14, fontWeight: 700, cursor: 'pointer',
                transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                fontFamily: "'Inter', sans-serif",
                boxShadow: '0 2px 8px rgba(124, 58, 237, 0.3)',
              }}>
                Найти
              </button>
            </div>

            {/* Category chips — horizontal scroll */}
            <div style={{
              display: 'flex', gap: 8, marginTop: 20,
              overflowX: 'auto' as const, scrollSnapType: 'x mandatory',
              paddingBottom: 4,
              msOverflowStyle: 'none' as const,
              scrollbarWidth: 'none' as const,
              maxWidth: 860,
            }}>
              {CATEGORIES.map(c => (
                <button
                  key={c.label}
                  onClick={() => setActiveCategory(activeCategory === c.label ? null : c.label)}
                  style={{
                    flexShrink: 0, scrollSnapAlign: 'start',
                    display: 'flex', alignItems: 'center', gap: 6,
                    borderRadius: 9999, padding: '9px 18px',
                    fontSize: 13, fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    border: activeCategory === c.label
                      ? `1.5px solid ${T.violetFocus}`
                      : '1px solid rgba(255,255,255,0.6)',
                    background: activeCategory === c.label
                      ? 'rgba(245, 240, 255, 0.9)'
                      : 'rgba(255, 255, 255, 0.6)',
                    backdropFilter: 'blur(12px)',
                    color: activeCategory === c.label ? T.violet : T.textDeep,
                    fontFamily: "'Inter', sans-serif",
                    whiteSpace: 'nowrap' as const,
                  }}
                >
                  <span style={{ fontSize: 15 }}>{c.icon}</span>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ FEATURED RAIL ═══ */}
        <section style={{
          maxWidth: 1280, margin: '0 auto', padding: isDesktop ? '0 32px' : '0 20px',
          animation: 'qcFadeUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.15s both',
        }}>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            marginBottom: 20,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <h2 style={{
                fontFamily: "'Lora', serif", fontSize: isDesktop ? 24 : 20, fontWeight: 600,
                margin: 0,
              }}>
                Рекомендуемые
              </h2>
              <div style={{
                width: isDesktop ? 80 : 48, height: 2, borderRadius: 1,
                background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`,
                opacity: 0.4,
              }} />
            </div>
            {/* Scroll arrows (desktop) */}
            {isDesktop && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => scrollFeatured('left')} style={{
                  width: 36, height: 36, borderRadius: 10,
                  border: `1px solid ${T.violetBorder}`, background: T.white,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', transition: 'all 0.2s',
                }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.textMuted} strokeWidth="2" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
                </button>
                <button onClick={() => scrollFeatured('right')} style={{
                  width: 36, height: 36, borderRadius: 10,
                  border: `1px solid ${T.violetBorder}`, background: T.white,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', transition: 'all 0.2s',
                }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.textMuted} strokeWidth="2" strokeLinecap="round"><path d="M9 18l6-6-6-6" /></svg>
                </button>
              </div>
            )}
          </div>

          <div
            ref={featuredRef}
            className="qc-featured-rail"
            style={{
              display: 'flex', gap: 16, overflowX: 'auto' as const,
              scrollSnapType: 'x mandatory', paddingBottom: 12,
            }}
          >
            {featured.map((m, i) => (
              <div
                key={m.id}
                onMouseEnter={() => setHoveredFeatured(m.id)}
                onMouseLeave={() => setHoveredFeatured(null)}
                style={{
                  minWidth: isDesktop ? 380 : 300, flexShrink: 0, scrollSnapAlign: 'start',
                  borderRadius: 24, overflow: 'hidden', cursor: 'pointer',
                  background: T.white,
                  border: `1px solid ${hoveredFeatured === m.id ? T.goldBorder : 'rgba(212, 175, 55, 0.15)'}`,
                  boxShadow: hoveredFeatured === m.id
                    ? '0 16px 48px rgba(212, 175, 55, 0.15), 0 4px 16px rgba(0,0,0,0.06)'
                    : '0 4px 20px rgba(212, 175, 55, 0.08)',
                  transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                  transform: hoveredFeatured === m.id ? 'translateY(-4px)' : 'translateY(0)',
                }}
              >
                {/* Gold accent line */}
                <div style={{
                  height: 3,
                  background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`,
                }} />

                {/* Photo area */}
                <div style={{
                  aspectRatio: '5/3', position: 'relative', overflow: 'hidden',
                  background: GRADIENTS[i % GRADIENTS.length],
                }}>
                  {/* Initials watermark */}
                  <div style={{
                    position: 'absolute', inset: 0, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                  }}>
                    <span style={{
                      fontFamily: "'Lora', serif", fontSize: 72, fontWeight: 700,
                      color: 'rgba(255,255,255,0.12)',
                    }}>{initials(m.name)}</span>
                  </div>

                  {/* Bottom gradient overlay */}
                  <div style={{
                    position: 'absolute', inset: 0,
                    background: 'linear-gradient(to top, rgba(26,22,37,0.6) 0%, transparent 50%)',
                  }} />

                  {/* Glass rating badge */}
                  <div style={{
                    position: 'absolute', bottom: 14, left: 14,
                    display: 'flex', alignItems: 'center', gap: 6,
                    borderRadius: 9999, padding: '6px 12px',
                    background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(16px)',
                    border: '1px solid rgba(255,255,255,0.15)',
                  }}>
                    <GoldStar size={13} />
                    <span style={{ fontSize: 14, fontWeight: 700, color: T.white }}>{m.rating}</span>
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>({m.reviews})</span>
                  </div>

                  {/* Verified badge */}
                  {m.verified && (
                    <div style={{
                      position: 'absolute', top: 14, right: 14,
                      width: 28, height: 28, borderRadius: 8,
                      background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(16px)',
                      border: '1px solid rgba(255,255,255,0.15)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                  )}

                  {/* Name overlay */}
                  <div style={{
                    position: 'absolute', bottom: 14, right: 14,
                    textAlign: 'right', maxWidth: '55%',
                  }}>
                    <span style={{
                      fontFamily: "'Lora', serif", fontSize: 18, fontWeight: 600,
                      color: T.white, textShadow: '0 1px 4px rgba(0,0,0,0.3)',
                      lineHeight: 1.2,
                    }}>{m.name}</span>
                  </div>
                </div>

                {/* Placard */}
                <div style={{ padding: '14px 18px 16px' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{
                        fontSize: 13, fontWeight: 600, color: T.violet,
                        fontFamily: "'Inter', sans-serif",
                      }}>{m.specialty}</span>
                      <span style={{ color: T.violetBorder, fontSize: 10 }}>●</span>
                      <span style={{ fontSize: 13, color: T.textMuted }}>{m.city.split(',')[1]?.trim()}</span>
                    </div>
                    {m.nextSlot && (
                      <span style={{
                        fontSize: 11, fontWeight: 600, color: T.success,
                        background: 'rgba(5, 150, 105, 0.06)',
                        borderRadius: 9999, padding: '3px 8px',
                      }}>{m.nextSlot.split(',')[0]}</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ═══ MAIN LAYOUT: Sidebar + Content ═══ */}
        <div style={{
          maxWidth: 1280, margin: '40px auto 0', padding: isDesktop ? '0 32px' : '0 20px',
          display: 'flex', gap: 36,
          animation: 'qcFadeUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.3s both',
        }}>

          {/* ── SIDEBAR (desktop only) ── */}
          {isDesktop && (
            <aside style={{
              width: 264, flexShrink: 0,
              position: 'sticky', top: 24, alignSelf: 'flex-start',
              maxHeight: 'calc(100vh - 48px)', overflowY: 'auto' as const,
              padding: 24, borderRadius: 24,
              background: T.white,
              border: `1px solid ${T.violetMuted}`,
              boxShadow: '0 1px 4px rgba(0,0,0,0.03)',
            }}>
              {filterContent}
            </aside>
          )}

          {/* ── Mobile filter button ── */}
          {!isDesktop && (
            <button
              onClick={() => setMobileFiltersOpen(true)}
              style={{
                position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
                zIndex: 40, display: 'flex', alignItems: 'center', gap: 8,
                borderRadius: 9999, padding: '14px 28px',
                background: T.violet, color: T.white, border: 'none',
                fontSize: 14, fontWeight: 700, cursor: 'pointer',
                boxShadow: '0 8px 32px rgba(124, 58, 237, 0.35)',
                fontFamily: "'Inter', sans-serif",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="16" y2="12" /><line x1="4" y1="18" x2="12" y2="18" />
              </svg>
              Фильтры
            </button>
          )}

          {/* ── Mobile filter drawer ── */}
          {!isDesktop && mobileFiltersOpen && (
            <div
              onClick={() => setMobileFiltersOpen(false)}
              style={{
                position: 'fixed', inset: 0, zIndex: 50,
                background: 'rgba(26, 22, 37, 0.4)',
                backdropFilter: 'blur(8px)',
              }}
            >
              <div
                onClick={e => e.stopPropagation()}
                style={{
                  position: 'absolute', bottom: 0, left: 0, right: 0,
                  maxHeight: '80vh', overflowY: 'auto' as const,
                  borderRadius: '28px 28px 0 0',
                  background: T.white, padding: '20px 20px 40px',
                  boxShadow: '0 -8px 32px rgba(0,0,0,0.12)',
                }}
              >
                {/* Drag handle */}
                <div style={{
                  width: 36, height: 4, borderRadius: 2,
                  background: T.violetMuted, margin: '0 auto 24px',
                }} />
                {filterContent}
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  style={{
                    width: '100%', marginTop: 28, borderRadius: 9999,
                    background: T.violet, color: T.white, border: 'none',
                    padding: '14px 0', fontSize: 15, fontWeight: 700,
                    cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                  }}
                >
                  Применить
                </button>
              </div>
            </div>
          )}

          {/* ── MAIN CONTENT ── */}
          <main style={{ flex: 1, minWidth: 0, paddingBottom: 100 }}>

            {/* Section heading + active filters count */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              marginBottom: 24,
            }}>
              <h2 style={{
                fontFamily: "'Lora', serif", fontSize: isDesktop ? 22 : 20, fontWeight: 600,
                margin: 0,
              }}>
                Все мастера
              </h2>
              <span style={{
                fontSize: 13, color: T.textMuted, fontFamily: "'Inter', sans-serif",
              }}>
                {grid.length} мастеров
              </span>
            </div>

            {/* Masters grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: isDesktop
                ? 'repeat(3, 1fr)'
                : 'repeat(auto-fill, minmax(280px, 1fr))',
              gap: 24,
            }}>
              {grid.map((m, i) => (
                <div
                  key={m.id}
                  onMouseEnter={() => setHoveredCard(m.id)}
                  onMouseLeave={() => setHoveredCard(null)}
                  style={{
                    borderRadius: 24, overflow: 'hidden', cursor: 'pointer',
                    border: `1px solid ${hoveredCard === m.id ? T.violetBorder : T.violetMuted}`,
                    background: T.white,
                    boxShadow: hoveredCard === m.id
                      ? '0 12px 40px rgba(124, 58, 237, 0.1), 0 4px 12px rgba(0,0,0,0.04)'
                      : '0 1px 4px rgba(0,0,0,0.03)',
                    transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                    transform: hoveredCard === m.id ? 'translateY(-4px)' : 'translateY(0)',
                  }}
                >
                  {/* Photo */}
                  <div style={{
                    height: isDesktop ? 180 : 160, position: 'relative', overflow: 'hidden',
                    background: GRADIENTS[(i + 3) % GRADIENTS.length],
                  }}>
                    <div style={{
                      position: 'absolute', inset: 0,
                      background: 'linear-gradient(to top, rgba(26,22,37,0.45) 0%, transparent 50%)',
                    }} />
                    {/* Initials */}
                    <div style={{
                      position: 'absolute', inset: 0, display: 'flex',
                      alignItems: 'center', justifyContent: 'center',
                    }}>
                      <span style={{
                        fontFamily: "'Lora', serif", fontSize: 52, fontWeight: 700,
                        color: 'rgba(255,255,255,0.15)',
                      }}>{initials(m.name)}</span>
                    </div>

                    {/* Glass rating */}
                    <div style={{
                      position: 'absolute', bottom: 12, left: 12,
                      display: 'flex', alignItems: 'center', gap: 5,
                      borderRadius: 9999, padding: '5px 10px',
                      background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(16px)',
                      border: '1px solid rgba(255,255,255,0.12)',
                    }}>
                      <GoldStar size={12} />
                      <span style={{ fontSize: 13, fontWeight: 700, color: T.white }}>{m.rating}</span>
                      <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>({m.reviews})</span>
                    </div>

                    {/* Verified */}
                    {m.verified && (
                      <div style={{
                        position: 'absolute', top: 12, right: 12,
                        width: 26, height: 26, borderRadius: 8,
                        background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(12px)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div style={{ padding: '18px 20px 20px' }}>
                    <h3 style={{
                      fontFamily: "'Lora', serif", fontSize: 17, fontWeight: 600,
                      color: T.dark, lineHeight: 1.2, margin: 0,
                    }}>{m.name}</h3>

                    <div style={{
                      display: 'flex', alignItems: 'center', gap: 8, marginTop: 8,
                    }}>
                      <span style={{
                        fontSize: 13, fontWeight: 600, color: T.violet,
                        fontFamily: "'Inter', sans-serif",
                      }}>{m.specialty}</span>
                      <span style={{ color: T.violetBorder, fontSize: 8 }}>●</span>
                      <span style={{ fontSize: 13, color: T.textMuted }}>{m.city.split(',')[0]}</span>
                    </div>

                    {m.nextSlot && (
                      <p style={{
                        marginTop: 12, display: 'flex', alignItems: 'center', gap: 6,
                        fontSize: 12, color: T.success, fontWeight: 600,
                        margin: '12px 0 0 0',
                      }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                        </svg>
                        {m.nextSlot}
                      </p>
                    )}

                    <div style={{
                      marginTop: 16, display: 'flex', justifyContent: 'space-between',
                      alignItems: 'center', gap: 12,
                      paddingTop: 16, borderTop: `1px solid ${T.violetMuted}`,
                    }}>
                      <span style={{
                        fontFamily: "'Lora', serif", fontSize: 16, fontWeight: 600,
                        color: T.dark,
                      }}>
                        от {m.price.toLocaleString('ru-RU')} ₽
                      </span>
                      <button style={{
                        borderRadius: 9999,
                        background: hoveredCard === m.id
                          ? `linear-gradient(135deg, ${T.violet} 0%, ${T.violetHover} 100%)`
                          : T.violet,
                        color: T.white,
                        border: 'none', padding: '10px 22px',
                        fontSize: 13, fontWeight: 700,
                        cursor: 'pointer',
                        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                        fontFamily: "'Inter', sans-serif",
                        boxShadow: hoveredCard === m.id ? '0 4px 12px rgba(124, 58, 237, 0.3)' : 'none',
                      }}>
                        Записаться
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ═══ EMPTY STATE (demo) ═══ */}
            <div style={{
              marginTop: 72, position: 'relative',
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              padding: '72px 20px', textAlign: 'center' as const,
            }}>
              {/* Atmospheric blobs */}
              <div style={{
                position: 'absolute', left: '50%', top: '50%',
                transform: 'translate(-65%, -55%)',
                width: 200, height: 200, borderRadius: '50%',
                opacity: 0.06, filter: 'blur(60px)',
                background: T.violet,
                animation: 'qcPulse 8s ease-in-out infinite',
              }} />
              <div style={{
                position: 'absolute', left: '50%', top: '50%',
                transform: 'translate(-30%, -45%)',
                width: 160, height: 160, borderRadius: '50%',
                opacity: 0.04, filter: 'blur(50px)',
                background: T.gold,
                animation: 'qcPulse 10s ease-in-out infinite 2s',
              }} />

              <div style={{
                position: 'relative', width: 80, height: 80, borderRadius: 24,
                background: T.violetLight, display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 24px rgba(124, 58, 237, 0.08)',
              }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={T.violet} strokeWidth="1.5" strokeLinecap="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>

              <h3 style={{
                fontFamily: "'Lora', serif", fontSize: 24, fontWeight: 600,
                marginTop: 28, color: T.dark,
              }}>
                В этом городе пока нет мастеров
              </h3>
              <p style={{
                fontSize: 15, color: T.textSecondary, marginTop: 12,
                maxWidth: 360, lineHeight: 1.6,
                fontFamily: "'Inter', sans-serif",
              }}>
                Мы готовим для вас лучших специалистов — совсем скоро они появятся здесь
              </p>
              <div style={{ display: 'flex', gap: 12, marginTop: 28, flexWrap: 'wrap' as const, justifyContent: 'center' }}>
                <button style={{
                  borderRadius: 9999,
                  background: T.violet, color: T.white,
                  border: 'none', padding: '13px 28px',
                  fontSize: 14, fontWeight: 700,
                  cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                  boxShadow: '0 4px 16px rgba(124, 58, 237, 0.25)',
                }}>
                  Сбросить фильтры
                </button>
                <button style={{
                  borderRadius: 9999, background: 'transparent',
                  color: T.textSecondary,
                  border: `1px solid ${T.violetBorder}`,
                  padding: '13px 28px', fontSize: 14, fontWeight: 600,
                  cursor: 'pointer', fontFamily: "'Inter', sans-serif",
                }}>
                  Все города
                </button>
              </div>
            </div>

            {/* ═══ FOOTER COUNTER ═══ */}
            <div style={{
              marginTop: 60, textAlign: 'center' as const,
              padding: '32px 0',
              borderTop: `1px solid ${T.violetMuted}`,
            }}>
              <p style={{
                fontSize: 13, color: T.textMuted,
                fontFamily: "'Inter', sans-serif",
              }}>
                <span style={{
                  fontFamily: "'Lora', serif", fontSize: 18, fontWeight: 600,
                  color: T.violet,
                }}>237</span>{' '}
                мастеров красоты в Москве
              </p>
            </div>

          </main>
        </div>
      </div>
    </>
  )
}
