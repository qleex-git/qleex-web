/* eslint-disable */
'use client'

import React, { useState } from 'react'

const photos = [
  'linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)',
  'linear-gradient(135deg, #EC4899 0%, #F9A8D4 100%)',
  'linear-gradient(135deg, #D4AF37 0%, #F5D76E 100%)',
  'linear-gradient(135deg, #7C3AED 0%, #EC4899 100%)',
  'linear-gradient(135deg, #D4AF37 0%, #7C3AED 100%)',
]

const services = [
  { title: 'Маникюр', price: 1500, duration: 60 },
  { title: 'Педикюр', price: 2000, duration: 90 },
  { title: 'Наращивание', price: 3500, duration: 120 },
  { title: 'Гель-лак', price: 1000, duration: 45 },
]

const reviews = [
  { stars: 5, text: 'Потрясающая работа! Маникюр держится уже три недели, всем рекомендую.', name: 'Мария К.' },
  { stars: 5, text: 'Очень аккуратно и быстро. Уютная атмосфера, приду ещё!', name: 'Анна П.' },
  { stars: 4, text: 'Хороший мастер, всё понравилось. Записалась повторно на следующую неделю.', name: 'Ольга С.' },
]

const schedule = [
  { day: 'Пн', hours: '10:00 – 20:00' },
  { day: 'Вт', hours: '10:00 – 20:00' },
  { day: 'Ср', hours: '10:00 – 20:00' },
  { day: 'Чт', hours: '10:00 – 20:00' },
  { day: 'Пт', hours: '10:00 – 18:00' },
  { day: 'Сб', hours: '10:00 – 16:00' },
  { day: 'Вс', hours: 'Выходной' },
]

const similarMasters = [
  { name: 'Ирина М.', specialty: 'Маникюр', rating: 4.9, gradient: 'linear-gradient(135deg, #EC4899 0%, #F9A8D4 100%)' },
  { name: 'Алина Р.', specialty: 'Ногтевой сервис', rating: 4.7, gradient: 'linear-gradient(135deg, #7C3AED 0%, #A78BFA 100%)' },
  { name: 'Дарья В.', specialty: 'Маникюр', rating: 4.6, gradient: 'linear-gradient(135deg, #D4AF37 0%, #F5D76E 100%)' },
]

const todayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1

export default function ProfileV2FreshaPage() {
  const [activePhoto, setActivePhoto] = useState(0)
  const [liked, setLiked] = useState(false)

  return (
    <div style={{ background: '#FAFAF8', minHeight: '100vh' }}>
      <div style={{ maxWidth: 480, margin: '0 auto', position: 'relative' }}>

        {/* 1. Photo Carousel Hero */}
        <div style={{ position: 'relative' }}>
          <div
            style={{
              display: 'flex',
              overflowX: 'auto',
              scrollSnapType: 'x mandatory',
              WebkitOverflowScrolling: 'touch',
              scrollbarWidth: 'none',
            }}
            onScroll={(e) => {
              const el = e.currentTarget
              const index = Math.round(el.scrollLeft / el.clientWidth)
              setActivePhoto(index)
            }}
          >
            {photos.map((bg, i) => (
              <div
                key={i}
                style={{
                  flex: '0 0 100%',
                  aspectRatio: '4/5',
                  background: bg,
                  scrollSnapAlign: 'start',
                }}
              />
            ))}
          </div>

          {/* Back button */}
          <button
            style={{
              position: 'absolute',
              top: 16,
              left: 16,
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: 'rgba(0,0,0,0.45)',
              border: 'none',
              color: '#fff',
              fontSize: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              backdropFilter: 'blur(8px)',
            }}
          >
            &#8592;
          </button>

          {/* Heart button */}
          <button
            onClick={() => setLiked(!liked)}
            style={{
              position: 'absolute',
              top: 16,
              right: 16,
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: 'rgba(0,0,0,0.45)',
              border: 'none',
              color: liked ? '#EC4899' : '#fff',
              fontSize: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              backdropFilter: 'blur(8px)',
            }}
          >
            {liked ? '\u2665' : '\u2661'}
          </button>

          {/* Dot indicators */}
          <div
            style={{
              position: 'absolute',
              bottom: 16,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              gap: 6,
            }}
          >
            {photos.map((_, i) => (
              <div
                key={i}
                style={{
                  width: activePhoto === i ? 20 : 8,
                  height: 8,
                  borderRadius: 4,
                  background: activePhoto === i ? '#fff' : 'rgba(255,255,255,0.5)',
                  transition: 'all 0.3s ease',
                }}
              />
            ))}
          </div>
        </div>

        {/* 2. Profile Info */}
        <div style={{ padding: '24px 20px 0' }}>
          <h1
            style={{
              fontFamily: 'Georgia, serif',
              fontSize: 24,
              fontWeight: 700,
              color: '#1A1625',
              margin: 0,
            }}
          >
            Елена Смирнова
          </h1>
          <p style={{ color: '#6B5F85', fontSize: 14, margin: '4px 0 12px', lineHeight: 1.4 }}>
            Мастер маникюра · Екатеринбург
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 14, color: '#1A1625', fontWeight: 600 }}>
              ★ 4.8{' '}
              <span style={{ fontWeight: 400, color: '#6B5F85' }}>(24)</span>
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 13,
                color: '#16A34A',
                fontWeight: 500,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#16A34A',
                  display: 'inline-block',
                }}
              />
              Онлайн
            </span>
          </div>
        </div>

        {/* 3. Trust Pills */}
        <div style={{ display: 'flex', gap: 8, padding: '16px 20px 0', flexWrap: 'wrap' }}>
          {['127 визитов', '~15 мин ответ', '2 года на Qleex'].map((label) => (
            <span
              key={label}
              style={{
                background: '#F5F0FF',
                color: '#7C3AED',
                fontSize: 13,
                fontWeight: 500,
                padding: '6px 14px',
                borderRadius: 20,
                whiteSpace: 'nowrap',
              }}
            >
              {label}
            </span>
          ))}
        </div>

        {/* 4. Services */}
        <div style={{ padding: '28px 20px 0' }}>
          <h2
            style={{
              fontFamily: 'Georgia, serif',
              fontSize: 18,
              fontWeight: 700,
              color: '#1A1625',
              margin: '0 0 16px',
            }}
          >
            Услуги
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {services.map((s) => (
              <div
                key={s.title}
                style={{
                  background: '#fff',
                  borderRadius: 16,
                  padding: '16px 18px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                }}
              >
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: '#1A1625' }}>{s.title}</div>
                  <div style={{ fontSize: 13, color: '#6B5F85', marginTop: 4 }}>
                    {s.price} ₽ · {s.duration} мин
                  </div>
                </div>
                <button
                  style={{
                    background: 'none',
                    border: '1.5px solid #7C3AED',
                    color: '#7C3AED',
                    borderRadius: 12,
                    padding: '8px 16px',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Записаться &rarr;
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 5. Reviews */}
        <div style={{ padding: '28px 0 0' }}>
          <h2
            style={{
              fontFamily: 'Georgia, serif',
              fontSize: 18,
              fontWeight: 700,
              color: '#1A1625',
              margin: '0 0 16px',
              padding: '0 20px',
            }}
          >
            Отзывы
          </h2>
          <div
            style={{
              display: 'flex',
              overflowX: 'auto',
              gap: 12,
              padding: '0 20px',
              scrollSnapType: 'x mandatory',
              scrollbarWidth: 'none',
            }}
          >
            {reviews.map((r, i) => (
              <div
                key={i}
                style={{
                  flex: '0 0 280px',
                  background: '#fff',
                  borderRadius: 16,
                  padding: 18,
                  scrollSnapAlign: 'start',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                }}
              >
                <div style={{ fontSize: 14, color: '#D4AF37', letterSpacing: 2 }}>
                  {'★'.repeat(r.stars)}
                  {'☆'.repeat(5 - r.stars)}
                </div>
                <p
                  style={{
                    fontSize: 14,
                    color: '#1A1625',
                    lineHeight: 1.5,
                    margin: '10px 0',
                  }}
                >
                  &ldquo;{r.text}&rdquo;
                </p>
                <div style={{ fontSize: 13, color: '#6B5F85', fontWeight: 500 }}>{r.name}</div>
              </div>
            ))}
            <div style={{ flex: '0 0 8px' }} />
          </div>
        </div>

        {/* 6. Schedule */}
        <div style={{ padding: '28px 20px 0' }}>
          <h2
            style={{
              fontFamily: 'Georgia, serif',
              fontSize: 18,
              fontWeight: 700,
              color: '#1A1625',
              margin: '0 0 16px',
            }}
          >
            Расписание
          </h2>
          <div
            style={{
              background: '#fff',
              borderRadius: 16,
              overflow: 'hidden',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
          >
            {schedule.map((row, i) => {
              const isToday = i === todayIndex
              const isOff = row.hours === 'Выходной'
              return (
                <div
                  key={row.day}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 18px',
                    background: isToday ? '#7C3AED' : 'transparent',
                    borderBottom: i < schedule.length - 1 ? '1px solid #F5F0FF' : 'none',
                  }}
                >
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 600,
                      color: isToday ? '#fff' : '#1A1625',
                    }}
                  >
                    {row.day}
                    {isToday && (
                      <span style={{ fontWeight: 400, fontSize: 12, marginLeft: 6, opacity: 0.8 }}>
                        сегодня
                      </span>
                    )}
                  </span>
                  <span
                    style={{
                      fontSize: 14,
                      color: isToday ? 'rgba(255,255,255,0.9)' : isOff ? '#6B5F85' : '#1A1625',
                      fontStyle: isOff ? 'italic' : 'normal',
                    }}
                  >
                    {row.hours}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* 7. Similar Masters */}
        <div style={{ padding: '28px 0 0' }}>
          <h2
            style={{
              fontFamily: 'Georgia, serif',
              fontSize: 18,
              fontWeight: 700,
              color: '#1A1625',
              margin: '0 0 16px',
              padding: '0 20px',
            }}
          >
            Похожие мастера
          </h2>
          <div
            style={{
              display: 'flex',
              overflowX: 'auto',
              gap: 12,
              padding: '0 20px',
              scrollSnapType: 'x mandatory',
              scrollbarWidth: 'none',
            }}
          >
            {similarMasters.map((m, i) => (
              <div
                key={i}
                style={{
                  flex: '0 0 140px',
                  background: '#fff',
                  borderRadius: 16,
                  overflow: 'hidden',
                  scrollSnapAlign: 'start',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                }}
              >
                <div
                  style={{
                    aspectRatio: '1/1',
                    background: m.gradient,
                  }}
                />
                <div style={{ padding: '10px 12px 14px' }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#1A1625' }}>{m.name}</div>
                  <div style={{ fontSize: 12, color: '#6B5F85', marginTop: 2 }}>
                    {m.specialty}
                  </div>
                  <div style={{ fontSize: 12, color: '#D4AF37', marginTop: 4, fontWeight: 600 }}>
                    ★ {m.rating}
                  </div>
                </div>
              </div>
            ))}
            <div style={{ flex: '0 0 8px' }} />
          </div>
        </div>

        {/* 9. Bottom spacer */}
        <div style={{ height: 80 }} />

        {/* 8. Sticky Bottom Bar */}
        <div
          style={{
            position: 'fixed',
            bottom: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: '100%',
            maxWidth: 480,
            background: '#fff',
            borderTop: '1px solid #F5F0FF',
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 50,
            boxSizing: 'border-box',
          }}
        >
          <div>
            <span style={{ fontSize: 13, color: '#6B5F85' }}>от</span>{' '}
            <span style={{ fontSize: 20, fontWeight: 700, color: '#1A1625' }}>1 000 ₽</span>
          </div>
          <button
            style={{
              background: '#7C3AED',
              color: '#fff',
              border: 'none',
              borderRadius: 14,
              padding: '14px 32px',
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
              letterSpacing: 0.3,
            }}
          >
            Записаться
          </button>
        </div>
      </div>
    </div>
  )
}
