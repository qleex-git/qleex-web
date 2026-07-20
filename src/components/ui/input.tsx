import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Canonical text input. Style aligned with the BirthDatePicker /
 * DemographicsStep "comfortable" form-field pattern so dialogs, settings,
 * and auth all share the same look:
 *   - h-12, rounded-xl (matches the rest of the rounded-card aesthetic)
 *   - bg-surface-base (opaque, not transparent — sits cleanly on tinted surfaces)
 *   - border-border-interactive (visible at rest, focuses to brand violet)
 *   - focus: 2-px ring in primary/10 + primary border (premium, no shadcn glow)
 *   - aria-invalid maps to state-error border + matching ring
 *
 * For the "hero" auth identifier input (large, text-lg) use the bespoke
 * style inside AuthIdentifierStep.tsx — that one is intentionally bigger
 * because it's the primary input of the whole flow.
 *
 * A11y: pass `error` (the message, or any truthy flag) + `errorId` (the id of the
 * associated `<FormError>`) and the input wires `aria-invalid` + `aria-describedby`
 * itself — correctness becomes opt-OUT rather than opt-in. Both props are optional
 * and, when omitted, the rendered DOM is byte-identical to before, so none of the
 * existing call-sites change. An explicit `aria-invalid` / `aria-describedby` from
 * the caller still wins (the caller's `aria-describedby` is merged, not replaced).
 */
type InputProps = React.ComponentProps<"input"> & {
  /** Truthy → `aria-invalid` + the error ring. Usually the error message itself. */
  error?: React.ReactNode | boolean | null
  /** `id` of the `<FormError>` holding the message for this field. */
  errorId?: string
}

function Input({ className, type, error, errorId, ...props }: InputProps) {
  const hasError = Boolean(error)
  // Merge rather than replace: a field can legitimately have both a hint and an error.
  const describedBy =
    [hasError && errorId ? errorId : null, props["aria-describedby"]]
      .filter(Boolean)
      .join(" ") || undefined
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // Base shape + typography. Tinted bg + soft border = the field reads
        // as an inset card on white dialogs/surfaces without needing a heavy
        // stroke — same pattern Stripe / Linear use.
        // 14px at rest; bumped to 16px on coarse-pointer (touch) devices so
        // iOS Safari doesn't auto-zoom the viewport on focus — it zooms any
        // focused input whose font-size is < 16px. Same [@media(pointer:coarse)]
        // axis the buttons use for 44px tap targets; desktop keeps the 14px.
        "h-12 w-full min-w-0 rounded-xl border px-3.5 text-sm [@media(pointer:coarse)]:text-base outline-none transition-all",
        "bg-surface-tinted text-foreground placeholder:text-text-placeholder",
        "selection:bg-primary selection:text-primary-foreground",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        // Default border (subtle violet on tinted) + hover (lift) + focus (brand).
        // Focus uses a soft 3-px shadow-glow at 0.08 opacity instead of
        // Tailwind's `ring-*` utility — same pattern as AuthIdentifierStep,
        // gives the premium subtle look. `ring-*` produces a chunky solid
        // halo that reads as a debug outline, not a focus state.
        "border-border-interactive",
        "hover:border-border-focus hover:bg-surface-base",
        "focus:bg-surface-base focus:border-primary",
        "focus:shadow-[0_0_0_3px_rgba(var(--q-primary-rgb),0.08)]",
        // Error state takes precedence — red border + matching soft glow on focus.
        "aria-invalid:border-state-error",
        "aria-invalid:focus:border-state-error",
        "aria-invalid:focus:shadow-[0_0_0_3px_rgba(var(--q-state-error-solid-rgb),0.10)]",
        // File-input grooming (kept from shadcn for parity on rare file inputs)
        "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className,
      )}
      {...props}
      aria-invalid={props["aria-invalid"] ?? (hasError || undefined)}
      aria-describedby={describedBy}
    />
  )
}

export { Input }
