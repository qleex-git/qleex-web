import { describe, it, expect } from 'vitest'
import type { MasterProfile, Salon } from '@/types/api'
import {
  organizationSchema,
  websiteSchema,
  breadcrumbSchema,
  itemListSchema,
  masterSchema,
  salonSchema,
  faqSchema,
  landingServiceSchema,
  masterCanonicalUrl,
  SITE_URL,
} from '../schema'

function master(overrides: Partial<MasterProfile> = {}): MasterProfile {
  return {
    id: 'm-1',
    displayName: 'Анна Мастер',
    city: 'Москва',
    active: true,
    reviewCount: 0,
    services: [],
    badges: [],
    ...overrides,
  } as MasterProfile
}

function salon(overrides: Partial<Salon> = {}): Salon {
  return {
    id: 's-1',
    name: 'Салон Блеск',
    reviewCount: 0,
    masterCount: 3,
    precisionLevel: 'AREA',
    primaryColor: '#fff',
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  } as Salon
}

describe('organizationSchema / websiteSchema', () => {
  it('emits Organization with sameAs + linked WebSite, no SearchAction', () => {
    const org = organizationSchema()
    expect(org['@type']).toBe('Organization')
    expect(org.url).toBe(SITE_URL)
    expect(org.sameAs).toEqual(['https://t.me/qleex_com', 'https://instagram.com/qleex.com'])

    const site = websiteSchema()
    expect(site['@type']).toBe('WebSite')
    expect(site.inLanguage).toBe('ru-RU')
    expect(site.potentialAction).toBeUndefined() // sitelinks-searchbox отменён
  })
})

describe('breadcrumbSchema / itemListSchema', () => {
  it('builds 1-based positions and absolutizes relative urls', () => {
    const bc = breadcrumbSchema([
      { name: 'Главная', url: '/' },
      { name: 'Мастера', url: '/masters' },
    ])
    const els = bc.itemListElement as Array<Record<string, unknown>>
    expect(els[0]!.position).toBe(1)
    expect(els[1]!.item).toBe(`${SITE_URL}/masters`)
  })

  it('itemList keeps absolute urls intact', () => {
    const list = itemListSchema([{ name: 'Маникюр', url: `${SITE_URL}/categories/manicure` }])
    const els = list.itemListElement as Array<Record<string, unknown>>
    expect(els[0]!.url).toBe(`${SITE_URL}/categories/manicure`)
  })
})

describe('masterCanonicalUrl', () => {
  it('prefers slug, falls back to id route', () => {
    expect(masterCanonicalUrl({ slug: 'anna', id: 'm-1' })).toBe(`${SITE_URL}/m/anna`)
    expect(masterCanonicalUrl({ slug: undefined, id: 'm-1' })).toBe(`${SITE_URL}/masters/m-1`)
  })
})

describe('masterSchema — aggregateRating gate', () => {
  it('OMITS aggregateRating when reviewCount is 0', () => {
    const s = masterSchema(master({ reviewCount: 0, averageRating: 4.9 }))
    expect(s.aggregateRating).toBeUndefined()
  })

  it('OMITS aggregateRating when averageRating is not finite', () => {
    const s = masterSchema(master({ reviewCount: 12, averageRating: undefined }))
    expect(s.aggregateRating).toBeUndefined()
  })

  it('OMITS aggregateRating when averageRating is 0 (no ratingValue:0 leak)', () => {
    const s = masterSchema(master({ reviewCount: 12, averageRating: 0 }))
    expect(s.aggregateRating).toBeUndefined()
  })

  it('emits aggregateRating only with real reviews', () => {
    const s = masterSchema(master({ reviewCount: 12, averageRating: 4.7 }))
    expect(s.aggregateRating).toMatchObject({
      '@type': 'AggregateRating',
      ratingValue: 4.7,
      reviewCount: 12,
    })
  })
})

describe('masterSchema — offers / price gate', () => {
  it('includes price only when positive finite, and skips inactive services', () => {
    const s = masterSchema(
      master({
        services: [
          { id: 'a', title: 'Маникюр', price: 1500, active: true } as never,
          { id: 'b', title: 'Бесплатная консультация', price: 0, active: true } as never,
          { id: 'c', title: 'Скрытая', price: 2000, active: false } as never,
        ],
      }),
    )
    const offers = s.makesOffer as Array<Record<string, unknown>>
    expect(offers).toHaveLength(2) // inactive dropped
    expect(offers[0]!).toMatchObject({ price: 1500, priceCurrency: 'RUB' })
    expect(offers[1]!.price).toBeUndefined() // price 0 omitted
    expect(offers[1]!.priceCurrency).toBeUndefined()
  })

  it('omits makesOffer entirely when no active services', () => {
    const s = masterSchema(master({ services: [] }))
    expect(s.makesOffer).toBeUndefined()
  })
})

describe('masterSchema — optional field omission', () => {
  it('omits image/description/address when absent (no null/empty)', () => {
    const s = masterSchema(master({ bio: undefined, avatarUrl: undefined, city: '' as never }))
    expect(s.image).toBeUndefined()
    expect(s.description).toBeUndefined()
    expect(s.address).toBeUndefined()
    expect(s.areaServed).toBeUndefined()
    expect(JSON.stringify(s)).not.toContain('null')
  })

  it('uses ProfessionalService type and #business id from canonical', () => {
    const s = masterSchema(master({ slug: 'anna', id: 'm-1' }))
    expect(s['@type']).toBe('ProfessionalService')
    expect(s['@id']).toBe(`${SITE_URL}/m/anna#business`)
  })
})

describe('salonSchema', () => {
  it('city-level only when precision is not EXACT; no geo/streetAddress', () => {
    const s = salonSchema(salon({ precisionLevel: 'AREA', address: 'ул. Тверская, 1', city: 'Москва', latitude: 55, longitude: 37 }))
    expect(s.geo).toBeUndefined()
    const addr = s.address as Record<string, unknown>
    expect(addr.streetAddress).toBeUndefined()
    expect(addr.addressLocality).toBe('Москва')
  })

  it('emits geo + streetAddress when EXACT', () => {
    const s = salonSchema(salon({ precisionLevel: 'EXACT', address: 'ул. Тверская, 1', city: 'Москва', latitude: 55.7, longitude: 37.6 }))
    expect(s.geo).toMatchObject({ '@type': 'GeoCoordinates', latitude: 55.7 })
    expect((s.address as Record<string, unknown>).streetAddress).toBe('ул. Тверская, 1')
  })

  it('aggregateRating gated on reviewCount', () => {
    expect(salonSchema(salon({ reviewCount: 0, avgRating: 5 })).aggregateRating).toBeUndefined()
    expect(salonSchema(salon({ reviewCount: 4, avgRating: 0 })).aggregateRating).toBeUndefined()
    expect(salonSchema(salon({ reviewCount: 4, avgRating: 4.5 })).aggregateRating).toMatchObject({ reviewCount: 4 })
  })
})

describe('faqSchema', () => {
  it('maps q/a into Question/acceptedAnswer', () => {
    const s = faqSchema([{ q: 'Как записаться?', a: 'Через каталог.' }])
    const ents = s.mainEntity as Array<Record<string, unknown>>
    expect(ents[0]!).toMatchObject({
      '@type': 'Question',
      name: 'Как записаться?',
      acceptedAnswer: { '@type': 'Answer', text: 'Через каталог.' },
    })
  })
})

describe('landingServiceSchema', () => {
  const base = {
    name: 'Ногти в Москве',
    url: '/moscow/nails',
    lowPrice: 1500,
    offerCount: 48,
    areaServed: 'Москва',
    serviceType: 'Ногти',
  }

  it('Service + односторонний AggregateOffer с абсолютным url', () => {
    const s = landingServiceSchema(base)
    expect(s['@type']).toBe('Service')
    expect(s.url).toBe(`${SITE_URL}/moscow/nails`)
    expect(s.areaServed).toMatchObject({ '@type': 'City', name: 'Москва' })
    expect(s.offers).toEqual({
      '@type': 'AggregateOffer',
      priceCurrency: 'RUB',
      lowPrice: 1500,
      offerCount: 48,
    })
  })

  it('НЕ выдумывает highPrice и aggregateRating', () => {
    const s = landingServiceSchema(base)
    expect((s.offers as Record<string, unknown>).highPrice).toBeUndefined()
    expect(s.aggregateRating).toBeUndefined()
  })

  it('offerCount 0 / отсутствует — поле опускается целиком', () => {
    const s = landingServiceSchema({ ...base, offerCount: 0 })
    expect((s.offers as Record<string, unknown>).offerCount).toBeUndefined()
    expect((s.offers as Record<string, unknown>).lowPrice).toBe(1500)
  })

  it('без города — areaServed отсутствует, а не пустой', () => {
    const s = landingServiceSchema({ name: 'Ногти', url: '/categories/nails', lowPrice: 900 })
    expect(s.areaServed).toBeUndefined()
    expect(s.serviceType).toBeUndefined()
  })
})
