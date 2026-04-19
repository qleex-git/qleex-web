import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'

import { DeleteProfileDialog } from '../DeleteProfileDialog'

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return React.createElement(QueryClientProvider, { client: qc }, ui)
}

describe('DeleteProfileDialog', () => {
  it('renders trigger button', () => {
    render(wrap(
      <DeleteProfileDialog
        trigger={<button>Delete Profile</button>}
        title="Delete?"
        description="This is irreversible"
        confirmWord="DELETE"
        mutationFn={vi.fn()}
        queryKeysToInvalidate={[]}
        successMessage="Deleted"
      />,
    ))
    expect(screen.getByText('Delete Profile')).toBeInTheDocument()
  })
})
