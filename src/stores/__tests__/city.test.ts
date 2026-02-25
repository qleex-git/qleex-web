import { describe, it, expect, beforeEach } from 'vitest'
import { useCityStore, CITIES } from '../city'

describe('useCityStore', () => {
  beforeEach(() => {
    useCityStore.setState({ selectedCity: CITIES[0] })
  })

  it('default city is Екатеринбург', () => {
    expect(useCityStore.getState().selectedCity.name).toBe('Екатеринбург')
    expect(useCityStore.getState().selectedCity.slug).toBe('ekaterinburg')
  })

  it('setCity changes selected city', () => {
    const newCity = { id: '2', name: 'Москва', slug: 'moscow' }
    useCityStore.getState().setCity(newCity)
    expect(useCityStore.getState().selectedCity).toEqual(newCity)
  })

  it('CITIES has at least one entry', () => {
    expect(CITIES.length).toBeGreaterThanOrEqual(1)
    expect(CITIES[0]).toHaveProperty('id')
    expect(CITIES[0]).toHaveProperty('name')
    expect(CITIES[0]).toHaveProperty('slug')
  })
})
