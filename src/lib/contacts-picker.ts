/**
 * Contact Picker API — the mobile-native way to bring clients in.
 *
 * On a phone, "export your contacts to a .vcf and upload it" is a desktop instruction: iOS cannot
 * produce that file without a computer at all. The Contact Picker gives the master a system sheet,
 * they tick the people they actually serve, and the browser hands us ONLY those — the OS asks for
 * permission per invocation and never grants standing access to the address book.
 *
 * That is also the shape Apple's review guidelines push toward (5.1.1: prefer an out-of-process
 * picker over full access to Contacts) and what YCLIENTS/Altegio do in their apps. We convert the
 * selection into a CSV file and feed it through the SAME import pipeline — so the master still gets
 * the preview, the per-row checkboxes and the 152-ФЗ attestation.
 *
 * Availability: Chrome/Android over HTTPS, and only from a user gesture. Everything else falls back
 * to the file upload, which is why every call site must check {@link isContactPickerSupported}.
 */

type PickedContact = {
  name?: string[]
  tel?: string[]
  email?: string[]
}

type ContactsManager = {
  select: (props: string[], options?: { multiple?: boolean }) => Promise<PickedContact[]>
  getProperties: () => Promise<string[]>
}

function contactsManager(): ContactsManager | null {
  if (typeof navigator === 'undefined') return null
  const nav = navigator as Navigator & { contacts?: ContactsManager }
  // `ContactsManager` in window is what the spec tells you to feature-detect; without it the object
  // can exist but be non-functional.
  if (!nav.contacts || !('ContactsManager' in window)) return null
  return nav.contacts
}

export function isContactPickerSupported(): boolean {
  return contactsManager() !== null
}

/**
 * Open the system contact picker and return the selection as a CSV File, ready for the importer.
 * Returns null when the master picked nothing or the browser cannot do this.
 *
 * The CSV uses our own canonical headers, so it maps automatically and the master never sees a
 * column-mapping step for this path.
 */
export async function pickContactsAsFile(): Promise<File | null> {
  const manager = contactsManager()
  if (!manager) return null

  // Ask only for what an import can use. Requesting more would be a permission prompt for data we
  // would then throw away.
  const wanted = ['name', 'tel', 'email']
  let supported: string[] = wanted
  try {
    supported = await manager.getProperties()
  } catch {
    // Older implementations lack getProperties; the select() below will reject if a prop is unknown.
  }
  const props = wanted.filter(p => supported.includes(p))
  if (props.length === 0) return null

  const picked = await manager.select(props, { multiple: true })
  if (!picked || picked.length === 0) return null

  const rows = picked.map(c => [
    (c.name?.[0] ?? '').trim(),
    (c.tel?.[0] ?? '').trim(),
    (c.email?.[0] ?? '').trim(),
  ])

  const csv = [
    'Имя;Телефон;Email',
    // A contact's own name can start with '=' etc.; the file goes straight back into our parser, but
    // a master may also open it, so keep the same neutralisation the exports use.
    ...rows.map(cells => cells.map(escapeCell).join(';')),
  ].join('\n')

  // BOM so the file is also openable in Excel if the master ever saves it.
  return new File([`﻿${csv}`], 'contacts.csv', { type: 'text/csv' })
}

/**
 * Formula-neutralisation, minus the false positive that matters here: a phone number legitimately
 * starts with `+`, and prefixing it with `'` would make our own importer fail to parse it — the
 * contact would arrive without a phone. Only values that are NOT plain phone/number text get the
 * guard.
 */
function escapeCell(value: string): string {
  const looksLikePhone = /^\+?[\d\s()\-]+$/.test(value)
  const neutral = !looksLikePhone && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[;"\n\r]/.test(neutral) ? `"${neutral.replace(/"/g, '""')}"` : neutral
}
