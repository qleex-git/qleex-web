import { describe, it, expect, beforeEach } from 'vitest'
import { useCityStore, FALLBACK_CITIES, getTimezoneByCity, cityLabel } from '../city'

describe('useCityStore', () => {
  beforeEach(() => {
    const ekb = FALLBACK_CITIES.find((c) => c.id === 'ekaterinburg')!
    useCityStore.setState({ selectedCity: ekb })
  })

  it('default city is Екатеринбург', () => {
    expect(useCityStore.getState().selectedCity.name).toBe('Екатеринбург')
    expect(useCityStore.getState().selectedCity.slug).toBe('ekaterinburg')
  })

  it('setCity changes selected city', () => {
    const moscow = FALLBACK_CITIES.find((c) => c.id === 'moscow')!
    useCityStore.getState().setCity(moscow)
    expect(useCityStore.getState().selectedCity.name).toBe('Москва')
    expect(useCityStore.getState().selectedCity.timezone).toBe('Europe/Moscow')
  })

  it('FALLBACK_CITIES has timezone for every entry', () => {
    expect(FALLBACK_CITIES.length).toBeGreaterThanOrEqual(3)
    for (const city of FALLBACK_CITIES) {
      expect(city).toHaveProperty('id')
      expect(city).toHaveProperty('name')
      expect(city).toHaveProperty('slug')
      expect(city).toHaveProperty('timezone')
      expect(city.timezone).toBeTruthy()
    }
  })
})

describe('getTimezoneByCity', () => {
  it('returns timezone for known city', () => {
    expect(getTimezoneByCity('Екатеринбург')).toBe('Asia/Yekaterinburg')
    expect(getTimezoneByCity('Москва')).toBe('Europe/Moscow')
  })

  it('returns Europe/Moscow for unknown city', () => {
    expect(getTimezoneByCity('Неизвестный')).toBe('Europe/Moscow')
  })

  it('accepts custom cities list', () => {
    const custom = [{ id: 'x', name: 'TestCity', slug: 'x', timezone: 'Asia/Tokyo' }]
    expect(getTimezoneByCity('TestCity', custom)).toBe('Asia/Tokyo')
  })
})

describe('cityLabel', () => {
  it('shows only name when no region', () => {
    expect(cityLabel({ id: 'x', name: 'Москва', slug: 'x', timezone: 'Europe/Moscow' })).toBe('Москва')
  })

  it('shows name + region when region present', () => {
    expect(cityLabel({ id: 'x', name: 'Кировск', slug: 'x', timezone: 'Europe/Moscow', region: 'Мурманская обл.' })).toBe('Кировск, Мурманская обл.')
  })
})
