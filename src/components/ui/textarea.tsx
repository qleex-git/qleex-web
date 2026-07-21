import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

/**
 * Canonical multi-line field — the declared TWIN of `ui/input`.
 *
 * Everything that is not inherently single-line is copied from input.tsx on
 * purpose, so a dialog that mixes an `<Input>` and a `<Textarea>` reads as one
 * control family:
 *   - rounded-xl, bg-surface-tinted, border-border-interactive
 *   - focus: brand border + soft 3-px shadow glow (NOT Tailwind `ring-*`,
 *     which renders a chunky halo that reads as a debug outline)
 *   - `aria-invalid` maps to state-error border + matching red glow
 *
 * a11y — the reason this file exists rather than 20 ad-hoc `<textarea>`s:
 * pass `error` (the message, or any truthy flag) + `errorId` (the id of the
 * associated `<FormError>`) and the field wires `aria-invalid` +
 * `aria-describedby` itself. Correctness is opt-OUT, exactly as in `ui/input`.
 * Both props are optional and, when omitted, the rendered DOM carries no extra
 * attributes — drop-in for every existing call site. An explicit
 * `aria-invalid` / `aria-describedby` from the caller still wins (the caller's
 * `aria-describedby` is MERGED, not replaced: a field can legitimately have
 * both a hint and an error).
 *
 * iOS zoom floor — deliberately NOT declared here. globals.css already floors
 * every `textarea` at 16px on coarse pointers with an unlayered rule that
 * outranks Tailwind utilities. Re-declaring `[@media(pointer:coarse)]:text-base`
 * would be a second source of truth for the same behaviour; the split is pinned
 * by `__tests__/textarea.test.tsx`.
 *
 * No `asChild`. A textarea's value/rows/maxLength semantics do not survive
 * being projected onto another element, and Radix `Slot` concatenates
 * `className` WITHOUT tailwind-merge — so an `asChild` variant of this
 * component would silently stop honouring className overrides. If one is ever
 * added, it must run `cn()` itself and be covered by the tw-merge test.
 */
const textareaVariants = cva(
  cn(
    // Base shape + typography. 14px at rest on desktop; touch devices get the
    // 16px floor from globals.css (see the note above).
    "w-full min-w-0 rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-all",
    // min-h-20 (80px) keeps even a 2-row field comfortably over the 44px tap
    // minimum, matching the h-12 floor `ui/input` guarantees.
    "min-h-20",
    "bg-surface-tinted text-foreground placeholder:text-text-placeholder",
    "selection:bg-primary selection:text-primary-foreground",
    "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
    "border-border-interactive",
    "hover:border-border-focus hover:bg-surface-base",
    "focus:bg-surface-base focus:border-primary",
    "focus:shadow-[0_0_0_3px_rgba(var(--q-primary-rgb),0.08)]",
    "aria-invalid:border-state-error",
    "aria-invalid:focus:border-state-error",
    "aria-invalid:focus:shadow-[0_0_0_3px_rgba(var(--q-state-error-solid-rgb),0.10)]",
  ),
  {
    variants: {
      /**
       * The one axis real call sites actually differ on. `none` is the default
       * because a user-draggable handle inside a bottom sheet or a dialog
       * fights the sheet's own drag gesture; opt into `vertical` for long-form
       * fields that live on a page.
       */
      resize: {
        none: "resize-none",
        vertical: "resize-y",
        both: "resize",
      },
    },
    defaultVariants: {
      resize: "none",
    },
  },
)

type TextareaProps = React.ComponentProps<"textarea"> &
  VariantProps<typeof textareaVariants> & {
    /** Truthy → `aria-invalid` + the error ring. Usually the error message itself. */
    error?: React.ReactNode | boolean | null
    /** `id` of the `<FormError>` holding the message for this field. */
    errorId?: string
  }

function Textarea({ className, error, errorId, resize, ...props }: TextareaProps) {
  const hasError = Boolean(error)
  // Merge rather than replace: a field can legitimately have both a hint and an error.
  const describedBy =
    [hasError && errorId ? errorId : null, props["aria-describedby"]]
      .filter(Boolean)
      .join(" ") || undefined
  return (
    <textarea
      data-slot="textarea"
      className={cn(textareaVariants({ resize }), className)}
      {...props}
      aria-invalid={props["aria-invalid"] ?? (hasError || undefined)}
      aria-describedby={describedBy}
    />
  )
}

export { Textarea, textareaVariants }
