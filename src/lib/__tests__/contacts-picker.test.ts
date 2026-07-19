import { describe, it, expect, vi, afterEach } from 'vitest'
import { isContactPickerSupported, pickContactsAsFile } from '../contacts-picker'

/**
 * The picker's output is a file our own importer must read back perfectly. Asserting only "select()
 * was called" would let a regression in the delimiter, the BOM or the escaping through — and the
 * failure mode is silent: names arrive mangled, or a contact called "=cmd" becomes a formula in the
 * master's spreadsheet.
 */
function installPicker(contacts: unknown[], properties = ['name', 'tel', 'email']) {
  const select = vi.fn().mockResolvedValue(contacts)
  Object.defineProperty(window.navigator, 'contacts', {
    value: { select, getProperties: vi.fn().mockResolvedValue(properties) },
    configurable: true,
  })
  ;(window as unknown as Record<string, unknown>).ContactsManager = function ContactsManager() {}
  return select
}

/** jsdom's File has no .text() — read it the way a browser without that API would. */
function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

/** jsdom's File has neither .text() nor .arrayBuffer(); FileReader is what it does implement. */
function readBytes(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(file)
  })
}

afterEach(() => {
  Reflect.deleteProperty(window.navigator, 'contacts')
  Reflect.deleteProperty(window, 'ContactsManager')
})

describe('contacts picker', () => {
  it('is unsupported until both navigator.contacts and ContactsManager exist', () => {
    expect(isContactPickerSupported()).toBe(false)

    // navigator.contacts alone can exist while being non-functional — the spec says to check both.
    Object.defineProperty(window.navigator, 'contacts', { value: {}, configurable: true })
    expect(isContactPickerSupported()).toBe(false)

    installPicker([])
    expect(isContactPickerSupported()).toBe(true)
  })

  it('builds a CSV our importer reads: BOM, semicolons, canonical headers', async () => {
    installPicker([
      { name: ['Анна Петрова'], tel: ['+7 900 111-22-33'], email: ['anna@example.com'] },
      { name: ['Борис'], tel: ['89002223344'], email: [] },
    ])

    const file = await pickContactsAsFile()
    const text = await readFile(file!)

    expect(text).toContain('Имя;Телефон;Email')
    expect(text).toContain('Анна Петрова;+7 900 111-22-33;anna@example.com')
    expect(text).toContain('Борис;89002223344;')
    expect(file!.type).toBe('text/csv')

    // The BOM is in the BYTES (FileReader strips it while decoding), and it is what makes Excel on
    // Windows read the file as UTF-8 instead of showing кракозябры.
    const bytes = new Uint8Array(await readBytes(file!))
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf])
  })

  /**
   * Regression: the formula guard used to fire on a leading `+`, so every phone became `'+7…` and
   * our own importer could no longer parse it — the contact arrived with no phone at all.
   */
  it('does not mangle a phone number that starts with a plus', async () => {
    installPicker([{ name: ['Анна'], tel: ['+79001112233'], email: [] }])

    const text = await readFile((await pickContactsAsFile())!)

    expect(text).toContain('Анна;+79001112233;')
    expect(text).not.toContain("'+79001112233")
  })

  it('neutralises a contact name that would otherwise become a spreadsheet formula', async () => {
    installPicker([{ name: ['=HYPERLINK("http://evil","click")'], tel: ['+79001112233'], email: [] }])

    const text = await readFile((await pickContactsAsFile())!)

    // Quoted because it contains a quote, and prefixed so no spreadsheet evaluates it.
    expect(text).toContain('"\'=HYPERLINK(""http://evil"",""click"")"')
  })

  it('escapes a name containing the delimiter instead of splitting the row', async () => {
    installPicker([{ name: ['Петров; Иван'], tel: ['+79001112233'], email: [] }])

    const text = await readFile((await pickContactsAsFile())!)

    expect(text).toContain('"Петров; Иван";+79001112233;')
  })

  it('returns null when the master picks nothing — closing the sheet is not an error', async () => {
    installPicker([])
    await expect(pickContactsAsFile()).resolves.toBeNull()
  })

  it('asks only for the properties the device actually supports', async () => {
    const select = installPicker(
      [{ name: ['Анна'], tel: ['+79001112233'] }],
      ['name', 'tel'], // an older device without email support
    )

    await pickContactsAsFile()

    expect(select).toHaveBeenCalledWith(['name', 'tel'], { multiple: true })
  })
})
