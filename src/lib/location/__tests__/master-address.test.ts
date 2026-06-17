import { describe, it, expect } from 'vitest'
import { masterFullAddress } from '../master-address'

describe('masterFullAddress — canonical «г. {city}, {address}»', () => {
  it('combines city + city-less street part', () => {
    expect(masterFullAddress({ city: 'Чебоксары', address: 'ул. Ленина, д. 5' })).toBe(
      'г. Чебоксары, ул. Ленина, д. 5',
    )
  })

  it('combines city + a free-form manually typed street', () => {
    expect(masterFullAddress({ city: 'Чебоксары', address: 'Вызау 31' })).toBe('г. Чебоксары, Вызау 31')
  })

  it('returns null when there is no address (truly unspecified)', () => {
    expect(masterFullAddress({ city: 'Чебоксары', address: '' })).toBeNull()
    expect(masterFullAddress({ city: 'Чебоксары', address: '   ' })).toBeNull()
    expect(masterFullAddress({ city: 'Чебоксары' })).toBeNull()
  })

  it('returns the bare address when city is missing', () => {
    expect(masterFullAddress({ address: 'ул. Ленина, д. 5' })).toBe('ул. Ленина, д. 5')
  })

  it('does not duplicate the city when the address already leads with it', () => {
    expect(masterFullAddress({ city: 'Чебоксары', address: 'Чебоксары, ул. Ленина' })).toBe(
      'Чебоксары, ул. Ленина',
    )
    expect(masterFullAddress({ city: 'Чебоксары', address: 'г. Чебоксары, ул. Ленина' })).toBe(
      'г. Чебоксары, ул. Ленина',
    )
    expect(masterFullAddress({ city: 'Чебоксары', address: 'г Чебоксары, ул. Ленина' })).toBe(
      'г Чебоксары, ул. Ленина',
    )
    // «г.City» with no space after the dot must also be recognised.
    expect(masterFullAddress({ city: 'Чебоксары', address: 'г.Чебоксары, ул. Ленина' })).toBe(
      'г.Чебоксары, ул. Ленина',
    )
  })

  it('does not strip a leading «г» that is part of the street name', () => {
    // «Гагарина» starts with «г» but is not a locality token → city is prepended.
    expect(masterFullAddress({ city: 'Чебоксары', address: 'ул. Гагарина, 7' })).toBe(
      'г. Чебоксары, ул. Гагарина, 7',
    )
    expect(masterFullAddress({ city: 'Гаврилов', address: 'Гавриловская ул., 2' })).toBe(
      'г. Гаврилов, Гавриловская ул., 2',
    )
  })

  it('does NOT mistake a street that merely starts with the city letters for the city', () => {
    // city «Сочи» must not swallow «Сочинская ул.» (token-boundary check).
    expect(masterFullAddress({ city: 'Сочи', address: 'Сочинская ул., 4' })).toBe(
      'г. Сочи, Сочинская ул., 4',
    )
  })

  it('folds ё/е when de-duplicating the city', () => {
    expect(masterFullAddress({ city: 'Орёл', address: 'Орел, ул. Ленина' })).toBe('Орел, ул. Ленина')
  })

  it('trims surrounding whitespace', () => {
    expect(masterFullAddress({ city: '  Москва  ', address: '  ул. Тверская, 1  ' })).toBe(
      'г. Москва, ул. Тверская, 1',
    )
  })
})
