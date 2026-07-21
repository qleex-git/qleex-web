/**
 * M7 — the mobile country picker becomes a drag-dismissable drawer, and it
 * opens from INSIDE the auth drawer. Nesting is the part that bites: with
 * vaul's plain Root the inner drawer's drag propagates to the outer one, so a
 * swipe meant to close the country list drags the whole auth sheet away with
 * it, and dismissing the inner tears down both. `Drawer.NestedRoot` is what
 * keeps the two drag surfaces independent.
 *
 * jsdom cannot perform the drag, so what is pinned here is the *wiring* that
 * makes the drag safe — which root, which close funnel, where the scroller is.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'

vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }))

let nestedRootRendered = false
let plainRootRenderedForPicker = false
let nestedOpen: boolean | undefined
vi.mock('@/components/ui/drawer', async () => {
  const actual = await vi.importActual<typeof import('@/components/ui/drawer')>(
    '@/components/ui/drawer',
  )
  return {
    ...actual,
    DrawerNestedRoot: (props: React.ComponentProps<typeof actual.DrawerNestedRoot>) => {
      nestedRootRendered = true
      nestedOpen = props.open
      return React.createElement(actual.DrawerNestedRoot, props)
    },
    Drawer: (props: React.ComponentProps<typeof actual.Drawer>) => {
      if (props.open) plainRootRenderedForPicker = true
      return React.createElement(actual.Drawer, props)
    },
  }
})

import { PhoneInput } from '../PhoneInput'

describe('PhoneInput — mobile country picker', () => {
  it('opens the picker as a NESTED drawer, so its drag cannot move the auth sheet', async () => {
    const user = userEvent.setup({ delay: null })
    nestedRootRendered = false
    plainRootRenderedForPicker = false
    render(<PhoneInput onChange={vi.fn()} onReady={vi.fn()} onSubmit={vi.fn()} />)

    await user.click(screen.getByTestId('auth-country-picker-btn'))

    expect(nestedRootRendered).toBe(true)
    // A plain Root here would be the bug: vaul would treat the picker as a
    // sibling of the auth drawer rather than a child of it.
    expect(plainRootRenderedForPicker).toBe(false)
    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument()
  })

  it('pins the search field above its own scroller and exempts it from dragging', async () => {
    const user = userEvent.setup({ delay: null })
    render(<PhoneInput onChange={vi.fn()} onReady={vi.fn()} onSubmit={vi.fn()} />)
    await user.click(screen.getByTestId('auth-country-picker-btn'))

    const sticky = screen.getByTestId('bottom-sheet-sticky')
    // Text selection inside a drag surface is impossible — a search field that
    // is part of the drag zone cannot be corrected, only retyped.
    expect(sticky).toHaveAttribute('data-vaul-no-drag')
    expect(sticky).toContainElement(screen.getByLabelText('Поиск страны'))

    // …and the ~200 rows live in a real scroller, so a vertical drag over the
    // list scrolls it instead of being claimed by the sheet.
    const body = screen.getByTestId('bottom-sheet-body')
    expect(body.className).toContain('overflow-y-auto')
    expect(body).not.toContainElement(screen.getByLabelText('Поиск страны'))
  })

  it('closes only the picker when a country is chosen', async () => {
    const user = userEvent.setup({ delay: null })
    const onChange = vi.fn()
    render(<PhoneInput onChange={onChange} onReady={vi.fn()} onSubmit={vi.fn()} />)
    await user.click(screen.getByTestId('auth-country-picker-btn'))
    expect(nestedOpen).toBe(true)

    await user.click(await screen.findByText('Россия'))

    // Real dismissal, not just a flipped flag. `expectDrawerDismissed` (used by
    // the BottomNavShell suite) additionally requires a downward translate on
    // the panel — but a NESTED root animates by scaling its PARENT rather than
    // translating itself, and with no layout jsdom produces no transform at
    // all, so that third check does not apply here. `data-state` on both the
    // panel and its overlay is the part that carries over.
    await waitFor(() => {
      expect(document.querySelector('[data-slot="drawer-content"]'))
        .toHaveAttribute('data-state', 'closed')
      expect(document.querySelector('[data-slot="drawer-overlay"]'))
        .toHaveAttribute('data-state', 'closed')
    })
    expect(nestedOpen).toBe(false)
    // …and only the picker went: the field it belongs to is untouched. A
    // dismiss that propagated to the parent root would have taken it too.
    expect(screen.getByTestId('auth-country-picker-btn')).toBeInTheDocument()
    expect(screen.getByLabelText('Номер телефона')).toBeInTheDocument()
  })
})
