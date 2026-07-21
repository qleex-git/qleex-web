import { describe, it, expect } from 'vitest'
import { resolveSsrSeed } from '../ssrSeed'
import type { MasterFilters } from '@/hooks/useMasters'
import type { MasterProfileSummary } from '@/types/api'

const DATA = [{ id: 'm1', displayName: 'Аня' }] as unknown as MasterProfileSummary[]

/** Клиентские фильтры, какими их собирает useCatalogFilters (город — ИМЯ). */
function clientFilters(over: Partial<MasterFilters> = {}): MasterFilters {
  return { city: 'Москва', sort: 'DEFAULT', ...over }
}

describe('resolveSsrSeed', () => {
  it('отдаёт SSR-список, когда серверный и клиентский запросы совпадают', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow' },
        initialData: DATA,
        clientFilters: clientFilters(),
        listingType: 'all',
      }),
    ).toBe(DATA)
  })

  it('совпадение по slug города: сервер фетчил по имени, клиент фильтрует по имени', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'spb' },
        initialData: DATA,
        clientFilters: clientFilters({ city: 'Санкт-Петербург' }),
        listingType: 'all',
      }),
    ).toBe(DATA)
  })

  it('всероссийская посадочная (без города) совпадает с всероссийским клиентским запросом', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { category: 'MANICURE' },
        initialData: DATA,
        clientFilters: { sort: 'DEFAULT', category: 'MANICURE' },
        listingType: 'all',
      }),
    ).toBe(DATA)
  })

  it('НЕ отдаёт список, если клиент сузился на город, а сервер фетчил всю РФ', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { category: 'MANICURE' },
        initialData: DATA,
        clientFilters: clientFilters({ category: 'MANICURE' }),
        listingType: 'all',
      }),
    ).toBeUndefined()
  })

  it('НЕ отдаёт список другого города', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow' },
        initialData: DATA,
        clientFilters: clientFilters({ city: 'Казань' }),
        listingType: 'all',
      }),
    ).toBeUndefined()
  })

  it('НЕ отдаёт список при клиентских фильтрах, которых сервер не применял', () => {
    for (const extra of [
      { priceMin: 1000 },
      { priceMax: 5000 },
      { minRating: 4.5 },
      { availableToday: true },
      { latitude: 55.7, longitude: 37.6 },
      { metro: 'Арбатская' },
      { district: 'ЦАО' },
    ] as Partial<MasterFilters>[]) {
      expect(
        resolveSsrSeed({
          initialQuery: { city: 'moscow' },
          initialData: DATA,
          clientFilters: clientFilters(extra),
          listingType: 'all',
        }),
      ).toBeUndefined()
    }
  })

  it('НЕ отдаёт список в режиме доступности (другой эндпоинт)', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow' },
        initialData: DATA,
        clientFilters: clientFilters({ availableDate: '2026-08-01' }),
        listingType: 'all',
      }),
    ).toBeUndefined()
  })

  it('НЕ отдаёт список при другом listingType (сервер фетчил всё)', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow' },
        initialData: DATA,
        clientFilters: clientFilters(),
        listingType: 'salon',
      }),
    ).toBeUndefined()
  })

  it('расхождение по q / sort / category — не сеет', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow', q: 'маникюр' },
        initialData: DATA,
        clientFilters: clientFilters(),
        listingType: 'all',
      }),
    ).toBeUndefined()
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow' },
        initialData: DATA,
        clientFilters: clientFilters({ sort: 'RATING' }),
        listingType: 'all',
      }),
    ).toBeUndefined()
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow', category: 'MANICURE' },
        initialData: DATA,
        clientFilters: clientFilters(),
        listingType: 'all',
      }),
    ).toBeUndefined()
  })

  it('null/пустые данные не сеются (пусть клиент сходит сам)', () => {
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow' },
        initialData: null,
        clientFilters: clientFilters(),
        listingType: 'all',
      }),
    ).toBeUndefined()
  })

  it('пустой массив — валидный SSR-ответ «предложения нет», сеется как есть', () => {
    const empty: MasterProfileSummary[] = []
    expect(
      resolveSsrSeed({
        initialQuery: { city: 'moscow' },
        initialData: empty,
        clientFilters: clientFilters(),
        listingType: 'all',
      }),
    ).toBe(empty)
  })
})
