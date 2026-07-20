import * as React from "react"
import { AlertCircleIcon } from "lucide-react"

import { cn } from "@/lib/utils"

interface FormErrorProps {
  id?: string
  children?: React.ReactNode
  className?: string
}

/**
 * Canonical inline field-error element. Renders nothing when there is no
 * message (empty/falsy children) so call-sites can pass a possibly-undefined
 * error message straight through without an extra guard.
 *
 * Pair with `fieldErrorProps` on the associated input so `aria-invalid` /
 * `aria-describedby` stay wired consistently across forms.
 */
function FormError({ id, children, className }: FormErrorProps) {
  // Render nothing for empty OR whitespace-only messages so a stray " " never
  // paints an icon-only alert bubble.
  if (!children || (typeof children === "string" && !children.trim())) return null

  return (
    // role="alert" is already an assertive live region — appropriate for a
    // blocking validation error. No explicit aria-live (a polite one would
    // contradict role="alert" and weaken the announcement).
    <p
      id={id}
      role="alert"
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
