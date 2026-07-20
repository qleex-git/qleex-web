import * as React from "react"
import { AlertCircleIcon } from "lucide-react"

import { cn } from "@/lib/utils"

interface FormErrorProps extends React.ComponentProps<"p"> {
  id?: string
  children?: React.ReactNode
  className?: string
  /**
   * Announce the message to screen readers the moment it appears (role="alert",
   * the default). Set to `false` for fields that re-validate on EVERY keystroke —
   * an assertive live region there interrupts the user on every character typed.
   * The message is still programmatically reachable because the control points at
   * it via `aria-describedby` (see `fieldErrorProps` / `<Input error errorId>`).
   */
  announce?: boolean
}

/**
 * Canonical inline field-error element. Renders nothing when there is no
 * message (empty/falsy children) so call-sites can pass a possibly-undefined
 * error message straight through without an extra guard.
 *
 * Pair with `fieldErrorProps` on the associated input so `aria-invalid` /
 * `aria-describedby` stay wired consistently across forms.
 */
function FormError({ id, children, className, announce = true, ...rest }: FormErrorProps) {
  // Render nothing for empty OR whitespace-only messages so a stray " " never
  // paints an icon-only alert bubble.
  if (!children || (typeof children === "string" && !children.trim())) return null

  return (
    // role="alert" is already an assertive live region — appropriate for a
    // blocking validation error. No explicit aria-live (a polite one would
    // contradict role="alert" and weaken the announcement). `...rest` (spread
    // first) lets call-sites forward data-testid etc. without overriding the
    // authoritative id/role/className below.
    <p
      {...rest}
      id={id}
      role={announce ? "alert" : undefined}
      className={cn(
        "flex items-center gap-1.5 text-sm text-state-error",
        className
      )}
    >
      <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
      {children}
    </p>
  )
}

/**
 * Wires an input's `aria-invalid` / `aria-describedby` to the associated
 * `FormError` — pass the same `errorId` to both.
 */
function fieldErrorProps(hasError: boolean, errorId: string) {
  return {
    "aria-invalid": hasError || undefined,
    "aria-describedby": hasError ? errorId : undefined,
  }
}

export { FormError, fieldErrorProps }
