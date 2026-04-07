/* eslint-disable */
/*
 * ============================================================================
 * CONCEPT: Master Profile — Qleex Beauty Booking
 * ============================================================================
 * Aesthetic: Cinematic Editorial Profile — luxury magazine feature
 * Typography: Lora (display) + Inter (body)
 * Palette: Violet #7C3AED + Gold #D4AF37 on Warm White #FAFAF8
 * Pattern: Hero → Trust Bar → Book CTA → Tabs → Similar → Sticky Bar
 * UX: 44px touch targets, 4.5:1 contrast, mobile-first (max-width 640px)
 * ============================================================================
 */

'use client'

import { useState, useEffect, useRef, useMemo } from 'react'

/* ── Tokens ──────────────────────────────────────────────────────── */

const T = {
  violet: '#7C3AED',
  violetHover: '#6D28D9',
  violetDeep: '#4B3A6E',
  gold: '#D4AF37',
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
  success: '#059669',
}

/* ── Mock data ───────────────────────────────────────────────────── */

const MASTER = {
  id: '1',
  displayName: 'Анна Волкова',
  city: 'Москва',
  bio: 'Колорист и стилист с 8-летним опытом. Специализируюсь на сложных окрашиваниях: балаяж, аиртач, шатуш. Постоянно повышаю квалификацию в лучших академиях Европы.',
  averageRating: 4.9,
  reviewCount: 312,
  premium: true,
  cancellationWindowHours: 24,
  socialInstagram: 'anna_volkova_hair',
  portfolio: [
    { id: '1' }, { id: '2' }, { id: '3' },
    { id: '4' }, { id: '5' }, { id: '6' },
  ],
  services: [
    { id: 's1', title: 'Женская стрижка', price: 3500, durationMinutes: 60, description: 'Консультация + стрижка + укладка' },
    { id: 's2', title: 'Балаяж', price: 8500, durationMinutes: 180, description: 'Техника окрашивания с эффектом выгоревших волос. Включает тонирование и уход' },
    { id: 's3', title: 'Аиртач', price: 9000, durationMinutes: 210, description: 'Бесконтактная техника окрашивания для максимально естественного результата' },
    { id: 's4', title: 'Укладка', price: 2500, durationMinutes: 45, description: 'Укладка на любой повод: повседневная, вечерняя, свадебная' },
    { id: 's5', title: 'Кератиновое выпрямление', price: 7000, durationMinutes: 150, description: 'Профессиональное выпрямление с уходом' },
  ],
  schedule: [
    { dayOfWeek: 'MONDAY', startTime: '10:00', endTime: '19:00' },
    { dayOfWeek: 'TUESDAY', startTime: '10:00', endTime: '19:00' },
    { dayOfWeek: 'WEDNESDAY', startTime: '10:00', endTime: '19:00' },
    { dayOfWeek: 'THURSDAY', startTime: '10:00', endTime: '20:00' },
    { dayOfWeek: 'FRIDAY', startTime: '10:00', endTime: '20:00' },
    { dayOfWeek: 'SATURDAY', startTime: '11:00', endTime: '18:00' },
  ],
}

const REVIEWS = [
  { id: 'r1', rating: 5, text: 'Анна — лучший колорист! Мой балаяж выглядит потрясающе, все спрашивают где я красилась. Очень аккуратная работа, внимательна к деталям.', clientName: 'Мария К.', createdAt: '2026-03-25', masterReply: 'Мария, спасибо за такой тёплый отзыв! Жду вас на тонирование через 6 недель' },
  { id: 'r2', rating: 5, text: 'Хожу к Анне уже 2 года, каждый раз результат превосходит ожидания. Профессионал своего дела!', clientName: 'Елена С.', createdAt: '2026-03-20', masterReply: null },
  { id: 'r3', rating: 4, text: 'Отличная стрижка, правда немного долго пришлось ждать. Но результат того стоил.', clientName: 'Ольга П.', createdAt: '2026-03-15', masterReply: 'Ольга, извините за ожидание! В следующий раз такого не повторится' },
  { id: 'r4', rating: 5, text: 'Делала кератин у Анны — волосы как шёлк! Эффект держится уже 4 месяца. Однозначно рекомендую.', clientName: 'Дарья И.', createdAt: '2026-03-10', masterReply: null },
  { id: 'r5', rating: 5, text: 'Свадебная укладка мечты. Анна выслушала все пожелания и сделала даже лучше, чем я представляла.', clientName: 'Алиса Р.', createdAt: '2026-02-28', masterReply: 'Алиса, было большой честью быть частью вашего особенного дня!' },
]

const SIMILAR = [
  { id: '2', name: 'Мария Козлова', specialty: 'Колорист', rating: 5.0, reviews: 189, price: 4000 },
  { id: '3', name: 'Елена Смирнова', specialty: 'Стилист', rating: 4.8, reviews: 247, price: 3000 },
  { id: '4', name: 'Дарья Иванова', specialty: 'Парикмахер', rating: 4.9, reviews: 156, price: 3200 },
  { id: '5', name: 'Ольга Петрова', specialty: 'Колорист', rating: 4.7, reviews: 98, price: 5500 },
]

const GRADIENTS = [
  'linear-gradient(145deg, #7C3AED 0%, #A78BFA 50%, #E8DEFF 100%)',
  'linear-gradient(145deg, #1A1625 0%, #4B3A6E 50%, #7C3AED 100%)',
  'linear-gradient(145deg, #D4AF37 0%, #F0D78C 50%, #FBF7EE 100%)',
  'linear-gradient(145deg, #6D28D9 0%, #9F7AEA 50%, #C084FC 100%)',
  'linear-gradient(145deg, #7C3AED 0%, #4B3A6E 40%, #D4AF37 100%)',
  'linear-gradient(145deg, #A78BFA 0%, #7C3AED 50%, #1A1625 100%)',
]

const CARD_GRADIENTS = [
  'linear-gradient(145deg, #9F7AEA 0%, #7C3AED 50%, #4B3A6E 100%)',
  'linear-gradient(145deg, #1A1625 0%, #6D28D9 50%, #A78BFA 100%)',
  'linear-gradient(145deg, #D4AF37 0%, #7C3AED 50%, #1A1625 100%)',
  'linear-gradient(145deg, #7C3AED 0%, #C084FC 50%, #F5F0FF 100%)',
]

const DAY_NAMES: Record<string, string> = {
  MONDAY: 'Пн', TUESDAY: 'Вт', WEDNESDAY: 'Ср',
  THURSDAY: 'Чт', FRIDAY: 'Пт', SATURDAY: 'Сб', SUNDAY: 'Вс',
}

const DAY_FULL: Record<string, string> = {
  MONDAY: 'Понедельник', TUESDAY: 'Вторник', WEDNESDAY: 'Среда',
  THURSDAY: 'Четверг', FRIDAY: 'Пятница', SATURDAY: 'Суббота', SUNDAY: 'Воскресенье',
}

const DAY_ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']

/* ── Helpers ──────────────────────────────────────────────────────── */

function initials(name: string): string {
  return name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins} мин`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m > 0 ? `${h} ч ${m} мин` : `${h} ч`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
}

function getTodayDay(): string {
  return new Date().toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase()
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

/* ── Animated counter hook ───────────────────────────────────────── */

function useCountUp(target: number, duration = 1200): number {
  const [count, setCount] = useState(0)
  const prevTarget = useRef(0)

  useEffect(() => {
    if (target <= 0 || target === prevTarget.current) return
    prevTarget.current = target
    const start = performance.now()
    let frame: number

    function tick(now: number) {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.round(eased * target))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration])

  return count
}

/* ── Star component ──────────────────────────────────────────────── */

function GoldStar({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill={T.gold}>
      <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
    </svg>
  )
}

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div style={{ display: 'flex', gap: 2 }}>
      {[1, 2, 3, 4, 5].map(i => (
        <svg key={i} width={size} height={size} viewBox="0 0 14 14"
          fill={i <= Math.round(rating) ? T.gold : T.violetBorder}>
          <path d="M7 1.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6L7 9.7l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L7 1.5z" />
        </svg>
      ))}
    </div>
  )
}

/* ── Glass button helper ─────────────────────────────────────────── */

function GlassButton({ children, style, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      style={{
        width: 44, height: 44, borderRadius: 14,
        background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid rgba(255,255,255,0.2)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        ...style,
      }}
    >
      {children}
    </button>
  )
}

/* ══════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ══════════════════════════════════════════════════════════════════════ */

export default function MasterProfileConcept() {
  const [activeTab, setActiveTab] = useState('services')
  const [expandedService, setExpandedService] = useState<string | null>(null)
  const [lightboxPhoto, setLightboxPhoto] = useState<number | null>(null)
  const [showAllReviews, setShowAllReviews] = useState(false)
  const [showStickyBar, setShowStickyBar] = useState(false)
  const [hoveredService, setHoveredService] = useState<string | null>(null)
  const [hoveredSimilar, setHoveredSimilar] = useState<string | null>(null)
  const bookBtnRef = useRef<HTMLButtonElement>(null)

  const isDesktop = useMediaQuery('(min-width: 900px)')
  const animatedReviewCount = useCountUp(MASTER.reviewCount)
  const today = useMemo(getTodayDay, [])
  const minPrice = Math.min(...MASTER.services.map(s => s.price))

  const tabs = useMemo(() => [
    { value: 'services', label: 'Услуги' },
    { value: 'portfolio', label: 'Портфолио' },
    { value: 'reviews', label: `Отзывы (${REVIEWS.length})` },
    { value: 'schedule', label: 'Расписание' },
  ], [])

  /* ── IntersectionObserver for sticky bar ── */
  useEffect(() => {
    if (!bookBtnRef.current) return
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0 },
    )
    observer.observe(bookBtnRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link
        href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Inter:wght@400;500;600;700;800&display=swap"
        rel="stylesheet"
      />

      <style>{`
        @keyframes mpFadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes mpPulse {
          0%, 100% { opacity: 0.06; }
          50% { opacity: 0.1; }
        }
        @keyframes mpSlideUp {
          from { opacity: 0; transform: translateY(100%); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes mpExpand {
          from { opacity: 0; max-height: 0; }
          to { opacity: 1; max-height: 200px; }
        }
        .mp-trust-rail::-webkit-scrollbar { display: none; }
        .mp-trust-rail { scrollbar-width: none; }
        .mp-similar-rail::-webkit-scrollbar { display: none; }
        .mp-similar-rail { scrollbar-width: none; }
        @media (prefers-reduced-motion: reduce) {
          * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
        }
      `}</style>

      <div style={{
        fontFamily: "'Inter', sans-serif",
        background: T.warmWhite,
        color: T.dark,
        minHeight: '100vh',
      }}>

        {/* ═══════════════════════════════════════════════════════════════
            HERO — Cinematic immersive header
            ═══════════════════════════════════════════════════════════════ */}
        <section style={{ position: 'relative', overflow: 'hidden' }}>
          {/* Background gradient area */}
          <div style={{
            aspectRatio: isDesktop ? '21/9' : '16/9',
            maxHeight: isDesktop ? 480 : 420,
            width: '100%',
            position: 'relative',
            background: 'linear-gradient(145deg, #7C3AED 0%, #4B3A6E 35%, #D4AF37 100%)',
          }}>
            {/* Ambient texture overlay */}
            <div style={{
              position: 'absolute', inset: 0,
              background: `
                radial-gradient(ellipse 60% 40% at 30% 30%, rgba(167, 139, 250, 0.3) 0%, transparent 70%),
                radial-gradient(ellipse 50% 50% at 70% 60%, rgba(212, 175, 55, 0.2) 0%, transparent 60%)
              `,
            }} />

            {/* Cinematic vignette */}
            <div style={{
              position: 'absolute', inset: 0,
              background: `
                linear-gradient(to bottom, transparent 35%, rgba(26,22,37,0.65) 100%),
                linear-gradient(to top, transparent 80%, rgba(26,22,37,0.25) 100%)
              `,
            }} />

            {/* Large initials watermark */}
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{
                fontFamily: "'Lora', serif", fontSize: 180, fontWeight: 700,
                color: 'rgba(255,255,255,0.04)', letterSpacing: '0.05em',
                userSelect: 'none',
              }}>
                {initials(MASTER.displayName)}
              </span>
            </div>

            {/* Back button */}
            <GlassButton style={{ position: 'absolute', top: 20, left: 20, zIndex: 10 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </GlassButton>

            {/* Share + Favorite */}
            <div style={{ position: 'absolute', top: 20, right: 20, zIndex: 10, display: 'flex', gap: 8 }}>
              <GlassButton>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                  <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
              </GlassButton>
              <GlassButton>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                  <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                </svg>
              </GlassButton>
            </div>

            {/* Glass rating badge */}
            <div style={{
              position: 'absolute', bottom: 20, right: 20, zIndex: 10,
              display: 'flex', alignItems: 'center', gap: 6,
              borderRadius: 9999, padding: '7px 14px',
              background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(255,255,255,0.2)',
            }}>
              <GoldStar size={14} />
              <span style={{ fontSize: 15, fontWeight: 700, color: T.white }}>{MASTER.averageRating}</span>
              <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>({animatedReviewCount})</span>
            </div>
          </div>

          {/* Profile card overlapping hero */}
          <div style={{
            position: 'relative', marginTop: -56, padding: '0 20px', zIndex: 10,
            animation: 'mpFadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.2s both',
          }}>
            <div style={{
              maxWidth: isDesktop ? 960 : 640, margin: '0 auto',
              display: 'flex', gap: 16, alignItems: 'end',
            }}>
              {/* Avatar */}
              <div style={{
                width: isDesktop ? 112 : 96, height: isDesktop ? 112 : 96, borderRadius: isDesktop ? 28 : 24, flexShrink: 0,
                background: `linear-gradient(135deg, ${T.violetLight} 0%, ${T.white} 100%)`,
                border: `4px solid ${T.warmWhite}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 8px 24px rgba(124, 58, 237, 0.12)',
              }}>
                <span style={{
                  fontFamily: "'Lora', serif", fontSize: 32, fontWeight: 700,
                  color: T.violet,
                }}>
                  {initials(MASTER.displayName)}
                </span>
              </div>

              {/* Name + meta */}
              <div style={{ paddingBottom: 6 }}>
                <h1 style={{
                  fontFamily: "'Lora', serif", fontSize: isDesktop ? 32 : 26, fontWeight: 600,
                  lineHeight: 1.15, letterSpacing: '-0.01em', margin: 0,
                }}>
                  {MASTER.displayName}
                </h1>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={T.textMuted} strokeWidth="2" strokeLinecap="round">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" />
                    </svg>
                    <span style={{ fontSize: 14, color: T.textSecondary }}>{MASTER.city}</span>
                  </div>
                  {MASTER.premium && (
                    <>
                      <span style={{ color: T.violetBorder, fontSize: 8 }}>●</span>
                      <span style={{
                        fontSize: 11, fontWeight: 700, color: T.goldText,
                        background: T.goldLight, borderRadius: 9999,
                        padding: '3px 10px', border: `1px solid ${T.goldBorder}`,
                        letterSpacing: '0.04em',
                      }}>PREMIUM</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Bio + Social */}
          <div style={{
            maxWidth: isDesktop ? 960 : 640, margin: '18px auto 0', padding: '0 20px',
            animation: 'mpFadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.35s both',
          }}>
            <p style={{
              fontSize: 14, lineHeight: 1.75, color: T.textSecondary, margin: 0,
            }}>
              {MASTER.bio}
            </p>

            {MASTER.socialInstagram && (
              <div style={{ marginTop: 14 }}>
                <span style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  fontSize: 13, fontWeight: 600, color: T.violet,
                  background: T.violetLight, borderRadius: 9999,
                  padding: '6px 14px', cursor: 'pointer',
                  transition: 'all 0.2s',
                }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <rect x="2" y="2" width="20" height="20" rx="5" />
                    <circle cx="12" cy="12" r="5" /><circle cx="17.5" cy="6.5" r="1.5" fill="currentColor" />
                  </svg>
                  @{MASTER.socialInstagram}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            TRUST BAR
            ═══════════════════════════════════════════════════════════════ */}
        <section style={{
          maxWidth: isDesktop ? 960 : 640, margin: '24px auto 0', padding: '0 20px',
          animation: 'mpFadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.45s both',
        }}>
          <div
            className="mp-trust-rail"
            style={{
              display: 'flex', gap: 10, overflowX: 'auto',
              scrollSnapType: 'x mandatory', paddingBottom: 4,
            }}
          >
            {[
              {
                icon: (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.violet} strokeWidth="2.5" strokeLinecap="round">
                    <path d="M9 12l2 2 4-4" /><path d="M12 2l3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 6.91-1.01z" />
                  </svg>
                ),
                iconBg: T.violetLight,
                title: 'Верифицирован',
                subtitle: 'Документы проверены',
              },
              {
                icon: (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.violet} strokeWidth="2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                  </svg>
                ),
                iconBg: T.violetLight,
                title: 'Отвечает за ~15 мин',
                subtitle: 'Обычно быстро',
              },
              {
                icon: (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.goldText} strokeWidth="2" strokeLinecap="round">
                    <path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 014-4h14" />
                    <path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 01-4 4H3" />
                  </svg>
                ),
                iconBg: T.goldLight,
                title: '87% возвращаются',
                subtitle: 'Постоянные клиенты',
              },
              {
                icon: (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.violet} strokeWidth="2" strokeLinecap="round">
                    <path d="M12 15l-2 5 6-3-6-3 2-5" /><path d="M2 12h3M19 12h3M12 2v3M12 19v3" />
                  </svg>
                ),
                iconBg: T.violetLight,
                title: '8 лет опыта',
                subtitle: 'С 2018 года',
              },
            ].map((item, i) => (
              <div key={i} style={{
                flexShrink: 0, scrollSnapAlign: 'start',
                display: 'flex', alignItems: 'center', gap: 10,
                borderRadius: 18, padding: '14px 16px',
                background: T.white, border: `1px solid ${T.violetMuted}`,
                transition: 'all 0.25s',
              }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 12, flexShrink: 0,
                  background: item.iconBg,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {item.icon}
                </div>
                <div>
                  <p style={{ fontSize: 13, fontWeight: 600, color: T.dark, margin: 0, whiteSpace: 'nowrap' }}>
                    {item.title}
                  </p>
                  <p style={{ fontSize: 11, color: T.textMuted, margin: '2px 0 0 0' }}>
                    {item.subtitle}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            BOOK BUTTON — IntersectionObserver target
            ═══════════════════════════════════════════════════════════════ */}
        <div style={{
          maxWidth: isDesktop ? 960 : 640, margin: '24px auto 0', padding: '0 20px',
          animation: 'mpFadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.55s both',
        }}>
          <button
            ref={bookBtnRef}
            style={{
              width: '100%', borderRadius: 9999,
              background: `linear-gradient(135deg, ${T.violet} 0%, ${T.violetHover} 100%)`,
              color: T.white, border: 'none',
              padding: '16px 0', fontSize: 15, fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
              boxShadow: '0 6px 24px rgba(124, 58, 237, 0.25)',
              fontFamily: "'Inter', sans-serif",
            }}
          >
            от {minPrice.toLocaleString('ru-RU')} ₽ · Записаться
          </button>
        </div>

        {/* ═══════════════════════════════════════════════════════════════
            PILL TABS — Sticky
            ═══════════════════════════════════════════════════════════════ */}
        <div style={{
          position: 'sticky', top: 0, zIndex: 30,
          borderBottom: `1px solid ${T.violetMuted}`,
          background: 'rgba(250, 250, 248, 0.92)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          padding: '14px 20px', marginTop: 24,
        }}>
          <div style={{
            maxWidth: isDesktop ? 960 : 640, margin: '0 auto',
            display: 'flex', gap: 6, overflowX: 'auto',
          }}>
            {tabs.map(tab => (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                style={{
                  flexShrink: 0, borderRadius: 9999, border: 'none',
                  padding: '10px 22px', fontSize: 14, fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                  whiteSpace: 'nowrap',
                  background: activeTab === tab.value ? T.violet : 'transparent',
                  color: activeTab === tab.value ? T.white : T.textSecondary,
                  fontFamily: "'Inter', sans-serif",
                  boxShadow: activeTab === tab.value ? '0 2px 8px rgba(124, 58, 237, 0.2)' : 'none',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════
            TAB CONTENT
            ═══════════════════════════════════════════════════════════════ */}
        <div style={{ maxWidth: isDesktop ? 960 : 640, margin: '0 auto', padding: '28px 20px 0' }}>

          {/* ── SERVICES TAB ── */}
          {activeTab === 'services' && (
            <div style={{
              display: 'grid',
              gridTemplateColumns: isDesktop ? 'repeat(2, 1fr)' : '1fr',
              gap: isDesktop ? 16 : 12,
            }}>
              {MASTER.services.map(svc => {
                const isExpanded = expandedService === svc.id
                const isHovered = hoveredService === svc.id
                return (
                  <div
                    key={svc.id}
                    onClick={() => setExpandedService(isExpanded ? null : svc.id)}
                    onMouseEnter={() => setHoveredService(svc.id)}
                    onMouseLeave={() => setHoveredService(null)}
                    style={{
                      borderRadius: 22, padding: 22, cursor: 'pointer',
                      background: T.white,
                      border: `1px solid ${isExpanded ? T.violetFocus : isHovered ? T.violetBorder : T.violetMuted}`,
                      transition: 'all 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
                      boxShadow: isExpanded
                        ? '0 8px 32px rgba(124, 58, 237, 0.08)'
                        : isHovered
                          ? '0 4px 16px rgba(0,0,0,0.04)'
                          : '0 1px 3px rgba(0,0,0,0.02)',
                    }}
                  >
                    <div style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 16,
                    }}>
                      <div style={{ flex: 1 }}>
                        <h3 style={{
                          fontFamily: "'Lora', serif", fontSize: 17, fontWeight: 600,
                          color: T.dark, lineHeight: 1.3, margin: 0,
                        }}>
                          {svc.title}
                        </h3>
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 8, marginTop: 8,
                        }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            fontSize: 12, color: T.textMuted, fontWeight: 500,
                          }}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                              <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                            </svg>
                            {formatDuration(svc.durationMinutes)}
                          </span>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                        <p style={{
                          fontFamily: "'Lora', serif", fontSize: 18, fontWeight: 600,
                          color: T.dark, margin: 0,
                        }}>
                          {svc.price.toLocaleString('ru-RU')} ₽
                        </p>
                        {/* Expand indicator */}
                        <svg
                          width="16" height="16" viewBox="0 0 24 24" fill="none"
                          stroke={T.textMuted} strokeWidth="2" strokeLinecap="round"
                          style={{
                            transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                          }}
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </div>
                    </div>

                    {/* Expanded content */}
                    {isExpanded && svc.description && (
                      <div style={{
                        marginTop: 16, paddingTop: 16,
                        borderTop: `1px solid ${T.violetMuted}`,
                        animation: 'mpFadeUp 0.3s ease-out',
                      }}>
                        <p style={{
                          fontSize: 14, lineHeight: 1.65, color: T.textSecondary,
                          marginBottom: 16, margin: '0 0 16px 0',
                        }}>
                          {svc.description}
                        </p>
                        <button
                          onClick={e => e.stopPropagation()}
                          style={{
                            width: '100%', borderRadius: 9999,
                            background: T.violet, color: T.white, border: 'none',
                            padding: '12px 0', fontSize: 14, fontWeight: 700,
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            fontFamily: "'Inter', sans-serif",
                          }}
                        >
                          Записаться
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* ── PORTFOLIO TAB ── */}
          {activeTab === 'portfolio' && (
            <>
              <div style={{
                display: 'grid',
                gridTemplateColumns: isDesktop ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)',
                gap: isDesktop ? 6 : 4,
                borderRadius: 20, overflow: 'hidden',
              }}>
                {MASTER.portfolio.map((p, i) => (
                  <div
                    key={p.id}
                    onClick={() => setLightboxPhoto(i)}
                    style={{
                      aspectRatio: i === 0 ? '1' : '1',
                      gridColumn: i === 0 ? 'span 2' : undefined,
                      gridRow: i === 0 ? 'span 2' : undefined,
                      background: GRADIENTS[i % GRADIENTS.length],
                      cursor: 'pointer', position: 'relative',
                      transition: 'opacity 0.3s',
                    }}
                  >
                    {/* Photo placeholder icon */}
                    <div style={{
                      position: 'absolute', inset: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <svg width={i === 0 ? 36 : 22} height={i === 0 ? 36 : 22} viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeLinecap="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="M21 15l-5-5L5 21" />
                      </svg>
                    </div>

                    {/* Hover overlay */}
                    <div style={{
                      position: 'absolute', inset: 0,
                      background: 'rgba(26, 22, 37, 0)',
                      transition: 'background 0.3s',
                    }} />
                  </div>
                ))}
              </div>

              {/* Lightbox */}
              {lightboxPhoto !== null && (
                <div
                  onClick={() => setLightboxPhoto(null)}
                  style={{
                    position: 'fixed', inset: 0, zIndex: 100,
                    background: 'rgba(26, 22, 37, 0.92)',
                    backdropFilter: 'blur(24px)',
                    WebkitBackdropFilter: 'blur(24px)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', padding: 40,
                  }}
                >
                  <div style={{
                    maxWidth: 600, width: '100%', aspectRatio: '4/3',
                    borderRadius: 24, overflow: 'hidden',
                    background: GRADIENTS[lightboxPhoto % GRADIENTS.length],
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: '0 24px 80px rgba(0,0,0,0.4)',
                  }}>
                    <span style={{
                      fontFamily: "'Lora', serif", fontSize: 28, fontWeight: 600,
                      color: 'rgba(255,255,255,0.35)',
                    }}>
                      Фото {lightboxPhoto + 1}
                    </span>
                  </div>

                  {/* Navigation arrows */}
                  {lightboxPhoto > 0 && (
                    <button
                      onClick={e => { e.stopPropagation(); setLightboxPhoto(lightboxPhoto - 1) }}
                      style={{
                        position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)',
                        width: 48, height: 48, borderRadius: 14,
                        background: 'rgba(255,255,255,0.1)', border: 'none',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer', transition: 'all 0.2s',
                      }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                        <path d="M15 18l-6-6 6-6" />
                      </svg>
                    </button>
                  )}
                  {lightboxPhoto < MASTER.portfolio.length - 1 && (
                    <button
                      onClick={e => { e.stopPropagation(); setLightboxPhoto(lightboxPhoto + 1) }}
                      style={{
                        position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)',
                        width: 48, height: 48, borderRadius: 14,
                        background: 'rgba(255,255,255,0.1)', border: 'none',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer', transition: 'all 0.2s',
                      }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                        <path d="M9 18l6-6-6-6" />
                      </svg>
                    </button>
                  )}

                  {/* Close */}
                  <button
                    onClick={e => { e.stopPropagation(); setLightboxPhoto(null) }}
                    style={{
                      position: 'absolute', top: 16, right: 16,
                      width: 48, height: 48, borderRadius: 14,
                      background: 'rgba(255,255,255,0.1)', border: 'none',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>

                  {/* Counter */}
                  <div style={{
                    position: 'absolute', bottom: 24, left: '50%', transform: 'translateX(-50%)',
                    fontSize: 13, color: 'rgba(255,255,255,0.5)', fontWeight: 500,
                  }}>
                    {lightboxPhoto + 1} / {MASTER.portfolio.length}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── REVIEWS TAB ── */}
          {activeTab === 'reviews' && (
            <div>
              {/* Rating summary */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24,
                borderRadius: 24, padding: 24,
                background: T.white, border: `1px solid ${T.violetMuted}`,
              }}>
                <div style={{ textAlign: 'center', flexShrink: 0 }}>
                  <p style={{
                    fontFamily: "'Lora', serif", fontSize: 48, fontWeight: 700,
                    color: T.dark, lineHeight: 1, margin: 0,
                  }}>
                    {MASTER.averageRating}
                  </p>
                  <div style={{ marginTop: 6 }}>
                    <Stars rating={MASTER.averageRating} size={16} />
                  </div>
                  <p style={{ fontSize: 12, color: T.textMuted, marginTop: 6, margin: '6px 0 0 0' }}>
                    {MASTER.reviewCount} отзывов
                  </p>
                </div>

                <div style={{
                  width: 1, height: 80, background: T.violetMuted, flexShrink: 0,
                }} />

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
                  {[5, 4, 3, 2, 1].map(star => {
                    const count = REVIEWS.filter(r => r.rating === star).length
                    const pct = REVIEWS.length > 0 ? (count / REVIEWS.length) * 100 : 0
                    return (
                      <div key={star} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 12, color: T.textMuted, width: 14, textAlign: 'right', fontWeight: 500 }}>{star}</span>
                        <GoldStar size={11} />
                        <div style={{
                          flex: 1, height: 6, borderRadius: 3,
                          background: T.violetMuted, overflow: 'hidden',
                        }}>
                          <div style={{
                            width: `${pct}%`, height: '100%', borderRadius: 3,
                            background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`,
                            transition: 'width 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
                          }} />
                        </div>
                        <span style={{ fontSize: 11, color: T.textMuted, width: 18, fontWeight: 500 }}>{count}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Reviews list */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: isDesktop ? 'repeat(2, 1fr)' : '1fr',
                gap: isDesktop ? 16 : 12,
              }}>
                {(showAllReviews ? REVIEWS : REVIEWS.slice(0, 3)).map(review => (
                  <div key={review.id} style={{
                    borderRadius: 22, padding: 22,
                    background: T.white, border: `1px solid ${T.violetMuted}`,
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {/* Client avatar */}
                        <div style={{
                          width: 36, height: 36, borderRadius: 10,
                          background: T.violetLight,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <span style={{
                            fontSize: 13, fontWeight: 700, color: T.violet,
                          }}>
                            {review.clientName[0]}
                          </span>
                        </div>
                        <div>
                          <p style={{ fontSize: 14, fontWeight: 600, color: T.dark, margin: 0 }}>
                            {review.clientName}
                          </p>
                          <p style={{ fontSize: 12, color: T.textMuted, margin: '2px 0 0 0' }}>
                            {formatDate(review.createdAt)}
                          </p>
                        </div>
                      </div>
                      <Stars rating={review.rating} size={13} />
                    </div>

                    {review.text && (
                      <p style={{
                        fontSize: 14, lineHeight: 1.65, color: T.textSecondary,
                        margin: '14px 0 0 0',
                      }}>
                        {review.text}
                      </p>
                    )}

                    {review.masterReply && (
                      <div style={{
                        marginTop: 14, padding: '14px 16px',
                        borderRadius: 16, background: T.violetLight,
                        borderLeft: `3px solid ${T.violet}`,
                      }}>
                        <p style={{
                          fontSize: 12, fontWeight: 700, color: T.violet,
                          margin: '0 0 6px 0',
                        }}>
                          Ответ мастера
                        </p>
                        <p style={{
                          fontSize: 13, lineHeight: 1.55, color: T.textSecondary,
                          margin: 0,
                        }}>
                          {review.masterReply}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {!showAllReviews && REVIEWS.length > 3 && (
                <button
                  onClick={() => setShowAllReviews(true)}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    width: '100%', marginTop: 16, padding: '14px 0',
                    borderRadius: 9999, border: `1px solid ${T.violetBorder}`,
                    background: 'transparent', color: T.violet,
                    fontSize: 14, fontWeight: 700, cursor: 'pointer',
                    transition: 'all 0.2s',
                    fontFamily: "'Inter', sans-serif",
                  }}
                >
                  Все отзывы ({REVIEWS.length})
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
              )}
            </div>
          )}

          {/* ── SCHEDULE TAB ── */}
          {activeTab === 'schedule' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {/* Week strip */}
              <div style={{
                display: 'flex', gap: 8, marginBottom: 24,
                overflowX: 'auto', scrollSnapType: 'x mandatory', paddingBottom: 4,
              }}>
                {DAY_ORDER.map(day => {
                  const entry = MASTER.schedule.find(e => e.dayOfWeek === day)
                  const isToday = day === today
                  const isOff = !entry
                  return (
                    <div key={day} style={{
                      flexShrink: 0, scrollSnapAlign: 'start',
                      width: 72, textAlign: 'center', padding: '14px 8px',
                      borderRadius: 18, cursor: 'pointer',
                      background: isToday ? T.violet : isOff ? T.violetMuted : T.white,
                      border: `1px solid ${isToday ? T.violet : T.violetMuted}`,
                      transition: 'all 0.25s',
                      boxShadow: isToday ? '0 4px 12px rgba(124, 58, 237, 0.2)' : 'none',
                    }}>
                      <p style={{
                        fontSize: 12, fontWeight: 700,
                        color: isToday ? 'rgba(255,255,255,0.7)' : T.textMuted,
                        margin: 0, letterSpacing: '0.02em',
                      }}>
                        {DAY_NAMES[day]}
                      </p>
                      <p style={{
                        fontSize: 12, marginTop: 6, fontWeight: 600,
                        color: isToday ? T.white : isOff ? T.textMuted : T.textSecondary,
                        margin: '6px 0 0 0',
                      }}>
                        {entry ? entry.startTime : 'Вых'}
                      </p>
                      {entry && (
                        <p style={{
                          fontSize: 11,
                          color: isToday ? 'rgba(255,255,255,0.55)' : T.textMuted,
                          margin: '2px 0 0 0',
                        }}>
                          {entry.endTime}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Full schedule list */}
              <div style={{
                borderRadius: 22, overflow: 'hidden',
                border: `1px solid ${T.violetMuted}`, background: T.white,
              }}>
                {DAY_ORDER.map((day, i) => {
                  const entry = MASTER.schedule.find(e => e.dayOfWeek === day)
                  const isToday = day === today
                  return (
                    <div key={day} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '16px 22px',
                      background: isToday ? T.violetLight : 'transparent',
                      borderTop: i > 0 ? `1px solid ${T.violetMuted}` : 'none',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {isToday && (
                          <div style={{
                            width: 7, height: 7, borderRadius: '50%',
                            background: T.violet,
                          }} />
                        )}
                        <span style={{
                          fontSize: 14, fontWeight: isToday ? 700 : 500,
                          color: isToday ? T.violet : T.dark,
                        }}>
                          {DAY_FULL[day]}
                        </span>
                      </div>
                      <span style={{
                        fontSize: 14, fontWeight: 500,
                        color: entry ? T.textSecondary : T.textMuted,
                      }}>
                        {entry ? `${entry.startTime} — ${entry.endTime}` : 'Выходной'}
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* Cancellation policy */}
              <div style={{
                marginTop: 16, padding: '16px 18px',
                borderRadius: 18, background: T.goldLight,
                border: `1px solid ${T.goldBorder}`,
                display: 'flex', alignItems: 'start', gap: 12,
              }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={T.goldText} strokeWidth="2" strokeLinecap="round" style={{ flexShrink: 0, marginTop: 2 }}>
                  <circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" />
                </svg>
                <p style={{ fontSize: 13, lineHeight: 1.55, color: T.goldText, margin: 0, fontWeight: 500 }}>
                  Бесплатная отмена за {MASTER.cancellationWindowHours} часов до записи
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ═══════════════════════════════════════════════════════════════
            SIMILAR MASTERS
            ═══════════════════════════════════════════════════════════════ */}
        <section style={{ marginTop: 52, paddingBottom: 120 }}>
          <div style={{ maxWidth: isDesktop ? 960 : 640, margin: '0 auto', padding: '0 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
              <h2 style={{
                fontFamily: "'Lora', serif", fontSize: 22, fontWeight: 600, margin: 0,
              }}>
                Похожие мастера
              </h2>
              <div style={{
                flex: 1, height: 2, borderRadius: 1, opacity: 0.3,
                background: `linear-gradient(90deg, ${T.violet}, ${T.gold})`,
              }} />
            </div>
          </div>

          <div style={{ maxWidth: isDesktop ? 960 : 640, margin: '0 auto', padding: '0 20px' }}>
          <div
            className="mp-similar-rail"
            style={{
              display: 'flex', gap: 14, overflowX: 'auto',
              scrollSnapType: 'x mandatory', paddingBottom: 8,
            }}
          >
            {SIMILAR.map((m, i) => (
              <div
                key={m.id}
                onMouseEnter={() => setHoveredSimilar(m.id)}
                onMouseLeave={() => setHoveredSimilar(null)}
                style={{
                  minWidth: isDesktop ? 260 : 200, flexShrink: 0, scrollSnapAlign: 'start',
                  borderRadius: 22, overflow: 'hidden', cursor: 'pointer',
                  border: `1px solid ${hoveredSimilar === m.id ? T.violetBorder : T.violetMuted}`,
                  background: T.white,
                  transition: 'all 0.35s cubic-bezier(0.4, 0, 0.2, 1)',
                  transform: hoveredSimilar === m.id ? 'translateY(-3px)' : 'translateY(0)',
                  boxShadow: hoveredSimilar === m.id
                    ? '0 8px 24px rgba(124, 58, 237, 0.1)'
                    : '0 1px 4px rgba(0,0,0,0.03)',
                }}
              >
                {/* Photo */}
                <div style={{
                  aspectRatio: '4/3', position: 'relative', overflow: 'hidden',
                  background: CARD_GRADIENTS[i % CARD_GRADIENTS.length],
                }}>
                  <div style={{
                    position: 'absolute', inset: 0,
                    background: 'linear-gradient(to top, rgba(0,0,0,0.3) 0%, transparent 50%)',
                  }} />
                  <div style={{
                    position: 'absolute', inset: 0, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                  }}>
                    <span style={{
                      fontFamily: "'Lora', serif", fontSize: 40, fontWeight: 700,
                      color: 'rgba(255,255,255,0.15)',
                    }}>{initials(m.name)}</span>
                  </div>
                  {/* Glass rating */}
                  <div style={{
                    position: 'absolute', bottom: 10, left: 10,
                    display: 'flex', alignItems: 'center', gap: 4,
                    borderRadius: 9999, padding: '4px 10px',
                    background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(16px)',
                    border: '1px solid rgba(255,255,255,0.12)',
                  }}>
                    <GoldStar size={11} />
                    <span style={{ fontSize: 12, fontWeight: 700, color: T.white }}>{m.rating}</span>
                  </div>
                </div>

                <div style={{ padding: '14px 16px 16px' }}>
                  <h3 style={{
                    fontFamily: "'Lora', serif", fontSize: 15, fontWeight: 600,
                    color: T.dark, lineHeight: 1.25, margin: 0,
                  }}>{m.name}</h3>
                  <p style={{ fontSize: 12, color: T.textMuted, margin: '5px 0 0 0' }}>{m.specialty}</p>
                  <p style={{
                    fontFamily: "'Lora', serif", fontSize: 14, fontWeight: 600,
                    color: T.dark, margin: '10px 0 0 0',
                  }}>
                    от {m.price.toLocaleString('ru-RU')} ₽
                  </p>
                </div>
              </div>
            ))}
          </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            STICKY BOOKING BAR
            ═══════════════════════════════════════════════════════════════ */}
        {showStickyBar && (
          <div style={{
            position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 50,
            background: 'rgba(250, 250, 248, 0.92)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            borderTop: `1px solid ${T.violetMuted}`,
            padding: '14px 20px calc(14px + env(safe-area-inset-bottom))',
            animation: 'mpSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
          }}>
            <div style={{
              maxWidth: isDesktop ? 960 : 640, margin: '0 auto',
              display: 'flex', alignItems: 'center', gap: 14,
            }}>
              <div style={{ flex: 1 }}>
                <p style={{
                  fontFamily: "'Lora', serif", fontSize: 16, fontWeight: 600,
                  color: T.dark, margin: 0,
                }}>
                  от {minPrice.toLocaleString('ru-RU')} ₽
                </p>
                <p style={{ fontSize: 12, color: T.textMuted, margin: '2px 0 0 0' }}>за услугу</p>
              </div>
              <button style={{
                borderRadius: 9999,
                background: `linear-gradient(135deg, ${T.violet} 0%, ${T.violetHover} 100%)`,
                color: T.white, border: 'none',
                padding: '14px 36px',
                fontSize: 14, fontWeight: 700, cursor: 'pointer',
                boxShadow: '0 4px 16px rgba(124, 58, 237, 0.25)',
                transition: 'all 0.2s',
                fontFamily: "'Inter', sans-serif",
              }}>
                Записаться
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
