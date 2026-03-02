import { describe, it, expect, beforeEach } from 'vitest'
import { useCityStore, CITIES, getTimezoneByCity } from '../city'

describe('useCityStore', () => {
  beforeEach(() => {
    const ekb = CITIES.find((c) => c.id === 'ekaterinburg')!
    useCityStore.setState({ selectedCity: ekb })
  })

  it('default city is Екатеринбург', () => {
    expect(useCityStore.getState().selectedCity.name).toBe('Екатеринбург')
    expect(useCityStore.getState().selectedCity.slug).toBe('ekaterinburg')
  })

  // TODO: uncomment when more cities are enabled
  // it('setCity changes selected city', () => {
  //   const moscow = CITIES.find((c) => c.id === 'moscow')!
  //   useCityStore.getState().setCity(moscow)
  //   expect(useCityStore.getState().selectedCity.name).toBe('Москва')
  //   expect(useCityStore.getState().selectedCity.timezone).toBe('Europe/Moscow')
  // })

  it('CITIES has timezone for every entry', () => {
    // TODO: restore to >= 10 when more cities are enabled
    expect(CITIES.length).toBeGreaterThanOrEqual(1)
    for (const city of CITIES) {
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
    // TODO: uncomment when more cities are enabled
    // expect(getTimezoneByCity('Москва')).toBe('Europe/Moscow')
    // expect(getTimezoneByCity('Владивосток')).toBe('Asia/Vladivostok')
  })

  it('returns Europe/Moscow for unknown city', () => {
    expect(getTimezoneByCity('Неизвестный')).toBe('Europe/Moscow')
  })
})
