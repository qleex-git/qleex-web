import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { PageHeader } from '../PageHeader'

describe('PageHeader', () => {
  it('renders title as h1', () => {
    render(<PageHeader title="Test Title" />)
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('Test Title')
  })

  it('renders description', () => {
    render(<PageHeader title="Title" description="Some description" />)
    expect(screen.getByText('Some description')).toBeInTheDocument()
  })

  it('renders actions', () => {
    render(<PageHeader title="Title" actions={<button>Action</button>} />)
    expect(screen.getByText('Action')).toBeInTheDocument()
  })

  it('renders back link on mobile', () => {
    render(<PageHeader title="Title" backHref="/back" />)
    const link = screen.getByLabelText('Назад')
    expect(link).toHaveAttribute('href', '/back')
  })

  it('renders breadcrumbs with aria-current on last item', () => {
    render(
      <PageHeader
        title="Detail Page"
        breadcrumbs={[
          { label: 'Home', href: '/' },
          { label: 'List', href: '/list' },
          { label: 'Current Item' },
        ]}
      />,
    )
    const nav = screen.getByLabelText('Breadcrumb')
    expect(nav).toBeInTheDocument()
    expect(screen.getByText('Current Item')).toHaveAttribute('aria-current', 'page')
  })

  it('does not render breadcrumbs when empty', () => {
    render(<PageHeader title="Title" />)
    expect(screen.queryByLabelText('Breadcrumb')).not.toBeInTheDocument()
  })
})
