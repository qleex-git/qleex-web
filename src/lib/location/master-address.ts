/**
 * Single source of truth for a master's human-readable address.
 *
 * Masters store the street part city-less (`address`, produced by
 * `formatShortAddress`) and the city separately (`city`). Everywhere we show
 * or copy an address we want the SAME canonical full form so there is no
 * confusion between the header line, the location card, and the clipboard.
 *
 *   { city: 'Чебоксары', address: 'ул. Ленина, д. 5' } → 'г. Чебоксары, ул. Ленина, д. 5'
 *   { city: 'Чебоксары', address: 'Вызау 31' }         → 'г. Чебоксары, Вызау 31'
 *   { city: 'Чебоксары', address: '' }                 → null  (truly no address)
 *
 * The street part is left exactly as the master entered it — DaData already
 * carries the correct type (ул./пр-кт/пер./…), so we never fabricate «ул.».
 */
export function masterFullAddress(m: {
  city?: string | null
  address?: string | null
}): string | null {
  const address = m.address?.trim()
  if (!address) return null

  const city = m.city?.trim()
  if (!city) return address

  // Defensive: if a manually-typed address already leads with the city
  // (with or without a «г.» prefix), don't duplicate it. The city must match
  // as a COMPLETE leading token — followed by a comma, space, or end — so a
  // street that merely starts with the city's letters (city «Сочи» vs street
  // «Сочинская ул.») is not mistaken for the city. `ё`/`е` are folded since
  // Russian address data spells them interchangeably.
  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е')
  const c = norm(city)
  // Drop an optional leading «г.» / «г.<city>» / «г <city>» prefix. Match «г»
  // only as a locality token — followed by a dot or whitespace — so a street
  // like «Гагарина» keeps its leading «г».
  const a = norm(address).replace(/^г(\.\s*|\s+)/, '')
  if (a === c || a.startsWith(`${c},`) || a.startsWith(`${c} `)) {
    return address
  }

  return `г. ${city}, ${address}`
}
