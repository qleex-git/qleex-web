import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

// mastersApi.* are mocked to return the ALREADY-UNWRAPPED DTO (the real methods do
// `.then(r => r.data.data!)`), so resolve with the bare object, not an ApiResponse envelope.
vi.mock('@/lib/api', () => ({
  mastersApi: {
    inspectClientImport: vi.fn(),
    importClientsPreview: vi.fn(),
    importClientsCommit: vi.fn(),
    importClientsRevert: vi.fn(),
    downloadClientImportTemplate: vi.fn(),
  },
}))

// The global setup mock of next/navigation omits notFound() — re-mock so the flag guard can call it.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND')
  }),
}))

import ClientImportPage from '../page'
import { mastersApi } from '@/lib/api'
import { notFound } from 'next/navigation'

const mockInspect = vi.mocked(mastersApi.inspectClientImport)
const mockPreview = vi.mocked(mastersApi.importClientsPreview)
const mockCommit = vi.mocked(mastersApi.importClientsCommit)
const mockTemplate = vi.mocked(mastersApi.downloadClientImportTemplate)
const mockNotFound = vi.mocked(notFound)

const FIELDS = [
  { value: 'NAME', label: 'Имя' },
  { value: 'PHONE', label: 'Телефон' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'BIRTHDAY', label: 'Дата рождения' },
  { value: 'NOTE', label: 'Комментарий' },
  { value: 'VISIT_DATE', label: 'Дата последнего визита' },
  { value: 'SPEND', label: 'Сумма' },
  { value: 'VISITS', label: 'Количество визитов' },
]

const inspectData = {
  format: 'CSV',
  sheets: [],
  sheetIndex: 0,
  headerRow: 0,
  headerRowCandidates: [0],
  columns: [
    { index: 0, header: 'Имя', samples: ['Анна', 'Борис'], autoMapped: 'NAME' },
    { index: 1, header: 'Телефон', samples: ['+79001112233'], autoMapped: 'PHONE' },
    { index: 2, header: 'Штрихкод', samples: ['A-1'], autoMapped: null },
  ],
  autoMapping: { 0: 'NAME', 1: 'PHONE' },
  fields: FIELDS,
  mappable: true,
  columnMappingSupported: true,
  mode: 'CLIENTS',
}

/** A file whose headers we could not recognise — the case manual mapping exists for. */
const unmappableInspect = {
  ...inspectData,
  columns: [
    { index: 0, header: 'Столбец А', samples: ['Анна'], autoMapped: null },
    { index: 1, header: 'Столбец Б', samples: ['+79001112233'], autoMapped: null },
  ],
  autoMapping: {},
  mappable: false,
}

const previewData = {
  totalRows: 2,
  truncated: false,
  mappedColumns: ['NAME', 'PHONE'],
  toCreate: 1,
  toLink: 1,
  toSkip: 0,
  degraded: 0,
  sheetIndex: 0,
  headerRow: 0,
  newTags: [],
  warnings: [],
  mode: 'CLIENTS',
  rows: [
    { rowNumber: 1, name: 'Анна', phone: '+79001112233', email: null, action: 'CREATE', existingClientId: null, degraded: false, issues: [], similarClientId: null, similarClientName: null },
    { rowNumber: 2, name: 'Борис', phone: '+79002223344', email: null, action: 'LINK_EXISTING', existingClientId: 'c1', degraded: false, issues: [], similarClientId: null, similarClientName: null },
  ],
}

const csvFile = () => new File(['name,phone\nАнна,+79001112233'], 'clients.csv', { type: 'text/csv' })

/** Upload → inspect → mapping step. Returns the user-event instance for further interaction. */
async function reachMappingStep(shape: unknown = inspectData) {
  mockInspect.mockResolvedValue(shape as never)
  const user = userEvent.setup()
  const { container } = render(<ClientImportPage />)
  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  await user.upload(input, csvFile())
  await user.click(screen.getByTestId('import-inspect-btn'))
  await waitFor(() => expect(mockInspect).toHaveBeenCalled())
  return user
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('NEXT_PUBLIC_CLIENT_IMPORT_ENABLED', 'true')
})

describe('Client Import Page', () => {
  it('calls notFound() when the import flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_CLIENT_IMPORT_ENABLED', 'false')
    expect(() => render(<ClientImportPage />)).toThrow()
    expect(mockNotFound).toHaveBeenCalled()
  })

  it('renders the upload step with the template download and a disabled continue button', () => {
    render(<ClientImportPage />)
    expect(screen.getByRole('heading', { name: 'Импорт базы клиентов' })).toBeInTheDocument()
    expect(screen.getByTestId('import-inspect-btn')).toBeDisabled()
    expect(screen.getByTestId('import-template-btn')).toBeEnabled()
    // Getting the file OUT of the old system is where masters actually get stuck, so the guide has
    // to be reachable from the very first screen.
    expect(screen.getByTestId('import-help-link')).toHaveAttribute('href', '/master/clients/import/help')
  })

  it('downloads the xlsx template', async () => {
    mockTemplate.mockResolvedValue(new Blob(['x']) as never)
    // jsdom implements neither of these; the component only needs them to not throw.
    URL.createObjectURL = vi.fn(() => 'blob:mock')
    URL.revokeObjectURL = vi.fn()
    const user = userEvent.setup()
    render(<ClientImportPage />)
    await user.click(screen.getByTestId('import-template-btn'))
    await waitFor(() => expect(mockTemplate).toHaveBeenCalledWith('xlsx', 'CLIENTS'))
  })

  it('shows the mapping step pre-filled with the automatic guess', async () => {
    await reachMappingStep()
    expect(screen.getByTestId('import-col-0')).toHaveValue('NAME')
    expect(screen.getByTestId('import-col-1')).toHaveValue('PHONE')
    // An unrecognised column stays unmapped rather than being force-fitted to some field.
    expect(screen.getByTestId('import-col-2')).toHaveValue('')
    expect(screen.getByText('Анна · Борис')).toBeInTheDocument()
  })

  it('sends the master-corrected mapping to preview, not the original guess', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    const user = await reachMappingStep()

    // The master decides the "Штрихкод" column is really the client's note.
    await user.selectOptions(screen.getByTestId('import-col-2'), 'NOTE')
    await user.click(screen.getByTestId('import-preview-btn'))

    await waitFor(() => expect(mockPreview).toHaveBeenCalledTimes(1))
    expect(mockPreview).toHaveBeenCalledWith(
      expect.any(File),
      { sheetIndex: 0, headerRow: 0, columns: { 0: 'NAME', 1: 'PHONE', 2: 'NOTE' } },
      { mode: 'CLIENTS' },
    )
  })

  it('blocks an unmappable file until name or phone is chosen', async () => {
    const user = await reachMappingStep(unmappableInspect)

    expect(screen.getByTestId('import-mapping-required')).toBeInTheDocument()
    expect(screen.getByTestId('import-preview-btn')).toBeDisabled()

    await user.selectOptions(screen.getByTestId('import-col-1'), 'PHONE')
    expect(screen.getByTestId('import-preview-btn')).toBeEnabled()
  })

  it('re-inspects when the header row changes, so columns are re-read from the new row', async () => {
    const user = await reachMappingStep()
    mockInspect.mockClear()

    await user.selectOptions(screen.getByTestId('import-headerrow-select'), '2')

    await waitFor(() => expect(mockInspect).toHaveBeenCalledWith(
      expect.any(File), { sheetIndex: 0, headerRow: 2 }, { mode: 'CLIENTS' },
    ))
  })

  it('skips the mapping step for a vCard (nothing to map)', async () => {
    mockInspect.mockResolvedValue({ ...inspectData, format: 'VCARD', columnMappingSupported: false, columns: [] } as never)
    mockPreview.mockResolvedValue(previewData as never)
    const user = userEvent.setup()
    const { container } = render(<ClientImportPage />)

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, new File(['BEGIN:VCARD'], 'contacts.vcf', { type: 'text/vcard' }))
    await user.click(screen.getByTestId('import-inspect-btn'))

    await waitFor(() => expect(mockPreview).toHaveBeenCalledTimes(1))
    expect(await screen.findByTestId('import-commit-btn')).toBeInTheDocument()
    expect(screen.queryByTestId('import-col-0')).not.toBeInTheDocument()
  })

  /**
   * Regression: going back from the preview swaps which component renders, which unmounts the
   * mapping step. When its selections lived in local state they silently reverted to the auto-guess
   * — and because NAME/PHONE auto-map fine, nothing looked wrong: the master re-approved a mapping
   * they never chose and the manual column was dropped from the import.
   */
  it('keeps the master-corrected mapping when going back from the preview', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    const user = await reachMappingStep()

    await user.selectOptions(screen.getByTestId('import-col-2'), 'NOTE')
    await user.click(screen.getByTestId('import-preview-btn'))
    await screen.findByTestId('import-commit-btn')

    await user.click(screen.getByRole('button', { name: /Назад/ }))

    // The correction is still there…
    expect(await screen.findByTestId('import-col-2')).toHaveValue('NOTE')
    // …and still reaches the server on the next preview.
    mockPreview.mockClear()
    await user.click(screen.getByTestId('import-preview-btn'))
    await waitFor(() => expect(mockPreview).toHaveBeenCalledWith(
      expect.any(File),
      { sheetIndex: 0, headerRow: 0, columns: { 0: 'NAME', 1: 'PHONE', 2: 'NOTE' } },
      { mode: 'CLIENTS' },
    ))
  })

  it('blocks the commit until the 152-FZ attestation is ticked', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    const user = await reachMappingStep()
    await user.click(screen.getByTestId('import-preview-btn'))

    expect(await screen.findByTestId('import-commit-btn')).toBeDisabled()
    await user.click(screen.getByTestId('import-consent-checkbox'))
    expect(screen.getByTestId('import-commit-btn')).toBeEnabled()
  })

  it('commits with the attestation AND the mapping, then shows the result', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    mockCommit.mockResolvedValue({
      batchId: 'b1', created: 1, linked: 1, skippedExistingAccount: 0, skippedDuplicateInFile: 0,
      skippedEmpty: 0, updated: 0, tagsCreated: 0, tagsAssigned: 0, tagsSkippedByCap: [], visitsCreated: 0, aggregatesReplaced: 0, mode: 'CLIENTS', excluded: 0,
    } as never)
    const user = await reachMappingStep()
    await user.click(screen.getByTestId('import-preview-btn'))
    await user.click(await screen.findByTestId('import-consent-checkbox'))
    await user.click(screen.getByTestId('import-commit-btn'))

    await waitFor(() => expect(mockCommit).toHaveBeenCalledTimes(1))
    // The mapping used for the preview MUST be the one committed — otherwise the master approves one
    // reading of the file and a different one is written.
    expect(mockCommit).toHaveBeenCalledWith(
      expect.any(File),
      expect.any(String),
      true,
      { sheetIndex: 0, headerRow: 0, columns: { 0: 'NAME', 1: 'PHONE' } },
      // Defaults: enrich existing clients, never overwrite the master's own data, never mint tags.
      { createTags: false, updateExisting: true, overwriteExisting: false, excludedRows: [], mode: 'CLIENTS' },
    )
    expect(await screen.findByTestId('import-done-btn')).toBeInTheDocument()
    expect(screen.getByText(/Импорт завершён/)).toBeInTheDocument()
  })

  it('offers tag creation only when the file brings new tags, and it is opt-in', async () => {
    mockPreview.mockResolvedValue({ ...previewData, newTags: ['VIP', 'ногти'] } as never)
    mockCommit.mockResolvedValue({
      batchId: 'b1', created: 1, linked: 1, skippedExistingAccount: 0, skippedDuplicateInFile: 0,
      skippedEmpty: 0, updated: 0, tagsCreated: 2, tagsAssigned: 2, tagsSkippedByCap: [], visitsCreated: 0, aggregatesReplaced: 0, mode: 'CLIENTS', excluded: 0,
    } as never)
    const user = await reachMappingStep()
    await user.click(screen.getByTestId('import-preview-btn'))

    const checkbox = await screen.findByTestId('import-create-tags')
    expect(checkbox).not.toBeChecked() // opt-in: a mis-mapped column must not fill the tag list

    await user.click(checkbox)
    await user.click(screen.getByTestId('import-consent-checkbox'))
    await user.click(screen.getByTestId('import-commit-btn'))

    await waitFor(() => expect(mockCommit).toHaveBeenCalledWith(
      expect.any(File), expect.any(String), true, expect.anything(),
      expect.objectContaining({ createTags: true }),
    ))
  })

  it('hides the overwrite switch until updating existing clients is on', async () => {
    mockPreview.mockResolvedValue({ ...previewData, toLink: 3 } as never)
    const user = await reachMappingStep()
    await user.click(screen.getByTestId('import-preview-btn'))

    // Enrich-existing is the default; overwriting the master's own data is not.
    expect(await screen.findByTestId('import-update-existing')).toBeChecked()
    expect(screen.getByTestId('import-overwrite')).not.toBeChecked()

    await user.click(screen.getByTestId('import-update-existing'))
    expect(screen.queryByTestId('import-overwrite')).not.toBeInTheDocument()
  })

  it('surfaces a preview warning before the master can commit', async () => {
    mockPreview.mockResolvedValue({
      ...previewData,
      warnings: ['В файле 3 клиентов без телефона, а добавить можно ещё 1 (лимит 1000).'],
    } as never)
    const user = await reachMappingStep()
    await user.click(screen.getByTestId('import-preview-btn'))

    expect(await screen.findByTestId('import-warning')).toHaveTextContent('без телефона')
  })

  it('switching to visit-history mode changes what is previewed and offered as a template', async () => {
    mockTemplate.mockResolvedValue(new Blob(['x']) as never)
    URL.createObjectURL = vi.fn(() => 'blob:mock')
    URL.revokeObjectURL = vi.fn()
    mockInspect.mockResolvedValue(inspectData as never)
    mockPreview.mockResolvedValue({ ...previewData, mode: 'VISITS' } as never)
    const user = userEvent.setup()
    const { container } = render(<ClientImportPage />)

    await user.click(screen.getByTestId('import-mode-visits'))
    await user.click(screen.getByTestId('import-template-btn'))
    await waitFor(() => expect(mockTemplate).toHaveBeenCalledWith('xlsx', 'VISITS'))

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, csvFile())
    await user.click(screen.getByTestId('import-inspect-btn'))
    await user.click(await screen.findByTestId('import-preview-btn'))

    await waitFor(() => expect(mockPreview).toHaveBeenCalledWith(
      expect.any(File), expect.anything(), { mode: 'VISITS' },
    ))
    expect(screen.getByText('Добавить визитов')).toBeInTheDocument()
  })

  // The «Что в файле» switch declared role="radiogroup"/role="radio" while
  // leaving both buttons in the tab order and handling no arrow keys — the role
  // promised a keyboard contract nothing implemented. It is a SegmentedControl
  // now; this pins the contract at the call site, not just in the primitive.
  it('the mode switch is a keyboard-navigable radiogroup, not two loose buttons', async () => {
    const user = userEvent.setup()
    render(<ClientImportPage />)

    const group = screen.getByRole('radiogroup', { name: 'Что в файле' })
    expect(group).toBeInTheDocument()

    const clients = screen.getByTestId('import-mode-clients')
    const visits = screen.getByTestId('import-mode-visits')
    expect(clients).toHaveAttribute('aria-checked', 'true')
    // One tab stop for the pair — the unchecked option is reached with arrows.
    expect(clients).toHaveAttribute('tabindex', '0')
    expect(visits).toHaveAttribute('tabindex', '-1')

    clients.focus()
    await user.keyboard('{ArrowRight}')
    expect(visits).toHaveFocus()
    expect(visits).toHaveAttribute('aria-checked', 'true')
    expect(clients).toHaveAttribute('aria-checked', 'false')

    await user.keyboard('{Home}')
    expect(clients).toHaveAttribute('aria-checked', 'true')
  })

  it('shows a fuzzy duplicate hint without linking the row', async () => {
    mockPreview.mockResolvedValue({
      ...previewData,
      rows: [{
        ...previewData.rows[0],
        similarClientId: 'c9',
        similarClientName: 'Мария Кузнецова',
      }],
    } as never)
    const user = await reachMappingStep()
    await user.click(screen.getByTestId('import-preview-btn'))

    expect(await screen.findByTestId('import-similar')).toHaveTextContent('Мария Кузнецова')
    // Still a CREATE — a hint must never quietly turn into a link. Assert on the ROW itself, since
    // «Создать»/«Привязать» also appear as summary-stat labels above the table.
    const row = (await screen.findByTestId('import-similar')).closest('[data-testid^="import-row-card-"]')!
    expect(row).toHaveTextContent('Создать')
    expect(row).not.toHaveTextContent('Привязать')
  })

  it('requires a phone (not a name) before previewing a visit history', async () => {
    const visitsShape = {
      ...inspectData,
      mode: 'VISITS',
      mappable: false,
      autoMapping: {},
      columns: [
        { index: 0, header: 'Имя', samples: ['Анна'], autoMapped: null },
        { index: 1, header: 'Телефон', samples: ['+79001112233'], autoMapped: null },
      ],
      fields: [
        { value: 'PHONE', label: 'Телефон' },
        { value: 'VISIT_DATE', label: 'Дата последнего визита' },
        { value: 'SERVICE', label: 'Услуга' },
        { value: 'SPEND', label: 'Сумма' },
      ],
    }
    mockInspect.mockResolvedValue(visitsShape as never)
    const user = userEvent.setup()
    const { container } = render(<ClientImportPage />)
    await user.click(screen.getByTestId('import-mode-visits'))
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, csvFile())
    await user.click(screen.getByTestId('import-inspect-btn'))

    // The field list is the mode's, so «Имя» isn't even offered — and without a phone the gate holds.
    expect(await screen.findByTestId('import-preview-btn')).toBeDisabled()
    await user.selectOptions(screen.getByTestId('import-col-1'), 'PHONE')
    expect(screen.getByTestId('import-preview-btn')).toBeEnabled()
  })

  /**
   * A phone book is not a client base: it also holds family, the dentist, a taxi dispatcher. The
   * master must be able to leave those out — and the choice has to reach the server, not just dim
   * the row.
   */
  it('lets the master untick a row and excludes it from the commit', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    mockCommit.mockResolvedValue({
      batchId: 'b1', created: 1, linked: 0, skippedExistingAccount: 0, skippedDuplicateInFile: 0,
      skippedEmpty: 0, updated: 0, tagsCreated: 0, tagsAssigned: 0, tagsSkippedByCap: [],
      visitsCreated: 0, aggregatesReplaced: 0, mode: 'CLIENTS', excluded: 1,
    } as never)
    const user = await reachMappingStep()
    await user.click(screen.getByTestId('import-preview-btn'))

    // Both rows are actionable → the commit button counts them.
    expect(await screen.findByTestId('import-commit-btn')).toHaveTextContent('(2)')

    await user.click(screen.getByTestId('import-row-2'))
    expect(screen.getByTestId('import-commit-btn')).toHaveTextContent('(1)')

    await user.click(screen.getByTestId('import-consent-checkbox'))
    await user.click(screen.getByTestId('import-commit-btn'))

    await waitFor(() => expect(mockCommit).toHaveBeenCalledWith(
      expect.any(File), expect.any(String), true, expect.anything(),
      expect.objectContaining({ excludedRows: [2] }),
    ))
  })

  it('unticking everything blocks the commit', async () => {
    mockPreview.mockResolvedValue(previewData as never)
    const user = await reachMappingStep()
    await user.click(screen.getByTestId('import-preview-btn'))
    await user.click(await screen.findByTestId('import-consent-checkbox'))

    await user.click(screen.getByTestId('import-toggle-all'))

    expect(screen.getByTestId('import-commit-btn')).toBeDisabled()
  })

  /**
   * On a phone «выгрузите контакты в .vcf» is a desktop instruction — iOS cannot produce that file
   * without a computer. The system picker asks for permission per selection instead of standing
   * access to the whole address book, which is also what Apple's guidelines push toward.
   */
  it('offers the system contact picker when the browser supports it', async () => {
    const select = vi.fn().mockResolvedValue([
      { name: ['Анна'], tel: ['+79001112233'], email: [] },
      { name: ['Борис'], tel: ['+79002223344'], email: ['b@x.ru'] },
    ])
    Object.defineProperty(window.navigator, 'contacts', {
      value: { select, getProperties: vi.fn().mockResolvedValue(['name', 'tel', 'email']) },
      configurable: true,
    })
    ;(window as unknown as Record<string, unknown>).ContactsManager = function ContactsManager() {}
    mockInspect.mockResolvedValue(inspectData as never)

    const user = userEvent.setup()
    render(<ClientImportPage />)
    await user.click(await screen.findByTestId('import-pick-contacts-btn'))

    // Only the fields an import can use are requested — asking for more would be a permission
    // prompt for data we would throw away.
    await waitFor(() => expect(select).toHaveBeenCalledWith(['name', 'tel', 'email'], { multiple: true }))
    // The selection becomes a normal file, so it goes through the same preview + consent flow.
    expect(screen.getByTestId('import-inspect-btn')).toBeEnabled()
  })

  it('hides the picker when the browser has no Contact Picker API', () => {
    // The previous test installs the API on the shared jsdom window — undo it, otherwise this
    // assertion would silently depend on test order.
    Reflect.deleteProperty(window.navigator, 'contacts')
    Reflect.deleteProperty(window, 'ContactsManager')

    render(<ClientImportPage />)
    expect(screen.queryByTestId('import-pick-contacts-btn')).not.toBeInTheDocument()
  })

  it('accepts an xlsx export (the backend routes on magic bytes, not the extension)', async () => {
    mockInspect.mockResolvedValue(inspectData as never)
    const user = userEvent.setup()
    const { container } = render(<ClientImportPage />)

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, new File(['PK'], 'yclients-export.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }))
    expect(screen.getByTestId('import-inspect-btn')).toBeEnabled()
    await user.click(screen.getByTestId('import-inspect-btn'))
    await waitFor(() => expect(mockInspect).toHaveBeenCalledTimes(1))
  })

  /**
   * M5 — «две десктоп-таблицы на телефоне». Both wizard steps used a `<table>` inside
   * `overflow-x-auto`: on a phone the mapping selects and the row checkboxes lived past
   * the right edge, which is exactly the control-hiding failure M8 is about.
   *
   * The mapping step is NOT a data list — it is a form (one control per file column), so
   * it becomes one responsive record list instead of a duplicated cards/table pair: a
   * stack on a phone, an aligned grid from `md` up. One rendered control per column, so
   * a mapping choice can never be made twice or made invisibly.
   */
  describe('mobile layout (M5)', () => {
    it('drops the horizontally scrolling table from the mapping step', async () => {
      const { container } = { container: document.body }
      await reachMappingStep()
      expect(container.querySelector('table')).toBeNull()
      expect(container.querySelector('.overflow-x-auto')).toBeNull()
    })

    it('renders one card per file column, each carrying header, samples and its select', async () => {
      await reachMappingStep()
      const card = screen.getByTestId('import-col-card-2')
      expect(card.dataset.slot).toBe('card')
      expect(card.textContent).toContain('Штрихкод')
      expect(card.textContent).toContain('A-1')
      // Exactly one control for that column — no duplicated desktop/mobile tree.
      expect(screen.getAllByTestId('import-col-2')).toHaveLength(1)
      expect(card).toContainElement(screen.getByTestId('import-col-2'))
    })

    it('drops the horizontally scrolling table from the preview step', async () => {
      mockPreview.mockResolvedValue(previewData as never)
      const user = await reachMappingStep()
      await user.click(screen.getByTestId('import-preview-btn'))
      await screen.findByTestId('import-commit-btn')

      expect(document.body.querySelector('table')).toBeNull()
      expect(document.body.querySelector('.overflow-x-auto')).toBeNull()
    })

    // The select-all row is a horizontal strip. It was briefly built with
    // `<Card asChild>`, which concatenates className across the component boundary
    // instead of merging it — the card's `flex-col` landed on the label with nothing
    // to cancel it, stacking checkbox / caption / count vertically. jsdom computes no
    // layout, but the CONCATENATED class string is observable on the real DOM node.
    it('lays the select-all row out horizontally, with no leaked flex-col', async () => {
      mockPreview.mockResolvedValue(previewData as never)
      const user = await reachMappingStep()
      await user.click(screen.getByTestId('import-preview-btn'))

      const label = (await screen.findByTestId('import-toggle-all')).closest('label')!
      const classes = label.className.split(/\s+/)
      expect(classes).toContain('flex')
      expect(classes).toContain('items-center')
      expect(classes).not.toContain('flex-col')
      // …and no second gap declaration riding along from the card.
      expect(classes.filter(c => /^gap-/.test(c))).toEqual(['gap-3'])
    })

    it('keeps each preview row selectable as a card with its name, phone and action', async () => {
      mockPreview.mockResolvedValue(previewData as never)
      const user = await reachMappingStep()
      await user.click(screen.getByTestId('import-preview-btn'))

      const card = await screen.findByTestId('import-row-card-1')
      expect(card.textContent).toContain('Анна')
      expect(card.textContent).toContain('+79001112233')
      expect(card.textContent).toContain('Создать')
      expect(screen.getAllByTestId('import-row-1')).toHaveLength(1)
      expect(card).toContainElement(screen.getByTestId('import-row-1'))
    })
  })
})
