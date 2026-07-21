"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * A WAI-ARIA radiogroup rendered as a segmented control.
 *
 * The reason it exists: three call sites had grown their own «row of buttons»
 * — two of them declaring `role="radiogroup"` + `role="radio"` while leaving
 * every button in the tab order and handling no arrow keys, one of them
 * conveying the selection through a background colour alone. A declared role
 * whose keyboard contract is not implemented is worse than no role at all: a
 * screen-reader user is told «radio 2 of 3, use the arrow keys» and the arrow
 * keys do nothing.
 *
 * What the pattern requires, and what this implements:
 *   - ONE tab stop for the whole group (roving `tabIndex`), landing on the
 *     checked option — or, when nothing is checked, on the first enabled one.
 *   - Arrow Left/Up → previous, Arrow Right/Down → next, wrapping at both ends;
 *     Home → first, End → last. Disabled options are skipped, never focused.
 *   - Selection follows focus (the standard radiogroup behaviour), so an arrow
 *     press both moves and selects.
 *
 * Deliberately NOT supported: `asChild`. Every other primitive here forwards to
 * whatever element the caller passes, but an option must be a real `<button>`
 * for Space/Enter activation and the `disabled` skipping above to hold. Letting
 * a caller substitute an `<a>` or a `<div>` would reintroduce exactly the class
 * of defect this primitive was written to remove.
 */

const segmentedControlVariants = cva(
  "group/segmented-control inline-flex items-center",
  {
    variants: {
      variant: {
        /** Free-standing pills on the page surface. */
        default: "flex-wrap gap-1.5",
        /** Pills inside a tinted track — the «one of two modes» look. */
        enclosed: "gap-1 rounded-xl bg-surface-tinted p-1",
      },
      fill: {
        none: "",
        /** Stretch to the container and split the width evenly. */
        equal: "flex w-full",
      },
    },
    defaultVariants: { variant: "default", fill: "none" },
  }
)

const segmentedControlItemVariants = cva(
  [
    "relative inline-flex items-center justify-center whitespace-nowrap text-sm font-medium",
    "transition-colors outline-none",
    "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
    "disabled:pointer-events-none disabled:opacity-50",
    "group-data-[fill=equal]/segmented-control:flex-1",
  ],
  {
    variants: {
      variant: {
        default: [
          "min-h-[var(--tap)] rounded-xl px-4",
          "bg-surface-tinted text-foreground/70 hover:text-foreground",
          "aria-checked:bg-primary aria-checked:text-primary-foreground",
        ],
        enclosed: [
          "min-h-[var(--tap)] rounded-lg px-3",
          "text-foreground/60 hover:text-foreground",
          "aria-checked:bg-card aria-checked:text-primary aria-checked:shadow-sm",
        ],
      },
    },
    defaultVariants: { variant: "default" },
  }
)

/** The values an option may carry. Kept to primitives so identity compares cleanly. */
type SegmentValue = string | number

type SegmentedControlContextValue = {
  value: SegmentValue | null | undefined
  select: (value: SegmentValue) => void
  disabled: boolean
  variant: NonNullable<VariantProps<typeof segmentedControlItemVariants>["variant"]>
  /**
   * Roving navigation lives on the OPTIONS, not on the group. Putting the
   * handler on the `role="radiogroup"` container would make it an interactive
   * element that is not focusable (jsx-a11y/interactive-supports-focus) — and
   * the container must NOT be focusable, that is the whole point of a roving
   * tab stop.
   */
  onItemKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void
}

const SegmentedControlContext = React.createContext<SegmentedControlContextValue | null>(null)

function useSegmentedControlContext(component: string) {
  const ctx = React.useContext(SegmentedControlContext)
  if (!ctx) {
    throw new Error(`<${component}> must be rendered inside <SegmentedControl>`)
  }
  return ctx
}

const ITEM_SELECTOR = '[data-slot="segmented-control-item"]:not([disabled])'

export interface SegmentedControlProps<T extends SegmentValue>
  extends Omit<React.ComponentProps<"div">, "onChange" | "defaultValue">,
    VariantProps<typeof segmentedControlVariants> {
  /** The checked value. Anything that matches no option leaves the group unchecked. */
  value: T | null | undefined
  onValueChange: (value: T) => void
  /** Disables every option in the group. */
  disabled?: boolean
}

function SegmentedControl<T extends SegmentValue>({
  className,
  value,
  onValueChange,
  disabled = false,
  variant = "default",
  fill = "none",
  children,
  ...props
}: SegmentedControlProps<T>) {
  const ref = React.useRef<HTMLDivElement>(null)

  // The roving tab stop normally belongs to the checked option, which each item
  // can decide on its own. The one case it cannot decide locally is «nothing is
  // checked» — ARIA then puts the tab stop on the first enabled option, and no
  // single item knows whether an earlier sibling matched. Reading it back off
  // the DOM keeps the items dumb and costs one querySelector over ~6 nodes.
  React.useEffect(() => {
    const root = ref.current
    if (!root) return
    const enabled = root.querySelectorAll<HTMLElement>(ITEM_SELECTOR)
    if (enabled.length === 0) return
    const hasStop = Array.from(enabled).some((el) => el.tabIndex === 0)
    if (!hasStop) enabled[0]!.tabIndex = 0
  })

  function handleItemKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.defaultPrevented || disabled) return

    const root = ref.current
    if (!root) return
    const options = Array.from(root.querySelectorAll<HTMLElement>(ITEM_SELECTOR))
    if (options.length === 0) return

    const from = options.indexOf(document.activeElement as HTMLElement)
    if (from === -1) return

    let to: number
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        to = (from + 1) % options.length
        break
      case "ArrowLeft":
      case "ArrowUp":
        to = (from - 1 + options.length) % options.length
        break
      case "Home":
        to = 0
        break
      case "End":
        to = options.length - 1
        break
      default:
        return
    }

    // Arrow keys inside a radiogroup must not also scroll the page.
    event.preventDefault()
    const target = options[to]!
    target.focus()
    // Selection follows focus. Going through the option's own click handler —
    // rather than reading a value off the DOM — is what keeps a numeric value
    // numeric; a `data-value` round-trip would hand the caller "30".
    target.click()
  }

  // Deliberately NOT memoised: `handleItemKeyDown` is re-created on every
  // render, so a useMemo keyed on the props would either be a lie or never hit.
  // A segmented control is a handful of buttons — the re-render is free, and an
  // honest object beats a memo that has to be argued with.
  const ctx: SegmentedControlContextValue = {
    value,
    select: (next) => onValueChange(next as T),
    disabled,
    variant: variant ?? "default",
    onItemKeyDown: handleItemKeyDown,
  }

  return (
    <SegmentedControlContext.Provider value={ctx}>
      <div
        ref={ref}
        role="radiogroup"
        data-slot="segmented-control"
        data-variant={variant}
        data-fill={fill}
        aria-disabled={disabled || undefined}
        className={cn(segmentedControlVariants({ variant, fill }), className)}
        {...props}
      >
        {children}
      </div>
    </SegmentedControlContext.Provider>
  )
}

export interface SegmentedControlItemProps
  extends Omit<React.ComponentProps<"button">, "value" | "onClick" | "onKeyDown"> {
  value: SegmentValue
}

function SegmentedControlItem({
  className,
  value,
  disabled,
  children,
  ...props
}: SegmentedControlItemProps) {
  const ctx = useSegmentedControlContext("SegmentedControlItem")
  const checked = ctx.value === value
  const isDisabled = disabled || ctx.disabled

  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      data-slot="segmented-control-item"
      data-state={checked ? "checked" : "unchecked"}
      // Roving tab stop: only the checked option is reachable with Tab; the
      // group is then navigated with the arrow keys.
      tabIndex={checked ? 0 : -1}
      disabled={isDisabled}
      onClick={() => ctx.select(value)}
      onKeyDown={ctx.onItemKeyDown}
      className={cn(segmentedControlItemVariants({ variant: ctx.variant }), className)}
      {...props}
    >
      {children}
    </button>
  )
}

export {
  SegmentedControl,
  SegmentedControlItem,
  segmentedControlVariants,
  segmentedControlItemVariants,
}
