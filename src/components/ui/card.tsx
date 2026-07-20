import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const cardVariants = cva(
  // rounded-2xl matches the dialog/sheet radius family and the radius the 4
  // migrated cards (KPICard/AnalyticsCard/StatCard/ReviewCard) shipped with.
  "flex flex-col rounded-2xl border border-rest bg-card text-card-foreground",
  {
    variants: {
      /**
       * Elevation language. `default` is the resting lift for a data surface
       * that sits directly on --q-surface-base (stat tiles, chart modules,
       * hero cards). `flat` is for anything that sits ON another card or wants
       * to read flush (list rows, settings panels, nested sections).
       */
      variant: {
        default: "shadow-[var(--shadow-elevated)]",
        elevated: "shadow-[var(--shadow-lifted)]",
        flat: "shadow-none",
        tinted: "bg-surface-tinted shadow-none",
      },
      /**
       * Canonical padding ramp. Call sites used to hand-roll `p-4` / `p-5` /
       * `p-6` in className because the primitive shipped no padding of its own
       * and CardHeader/CardContent (which own the canonical px-5) went unused.
       * `none` is for row-list cards that pad their own rows (divide-y) and for
       * the handful of asymmetric cards (px-5 py-4).
       */
      padding: {
        none: "",
        sm: "p-4",
        md: "p-5",
        lg: "p-6",
      },
      /**
       * Default is `none`, not `md`: 51 of the 55 call sites explicitly passed
       * `gap-0` to cancel the old `gap-4` base, and the 4 that wanted a gap
       * each wanted a *different* one (gap-3 / gap-5). Defaulting to none means
       * zero call sites need a gap override for the common case, and the rare
       * ones keep passing their own value in className (tailwind-merge lets an
       * explicit className gap win over the variant class).
       */
      gap: {
        none: "gap-0",
        md: "gap-4",
      },
    },
    defaultVariants: {
      variant: "default",
      padding: "md",
      gap: "none",
    },
  }
)

/**
 * `asChild` exists so a card can keep its own element semantics. A large share
 * of the hand-rolled cards this primitive replaces are `<section>` wrappers
 * around an `<h2>` — rendering them as `<div>` would silently delete sectioning
 * elements from the a11y outline. Rather than fork the styling, the card
 * forwards its classes onto the caller's element (same pattern as Button).
 */
function Card({
  className,
  variant = "default",
  padding = "md",
  gap = "none",
  asChild = false,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof cardVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"
  return (
    <Comp
      data-slot="card"
      data-variant={variant}
      className={cn(cardVariants({ variant, padding, gap, className }))}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-5 pt-4 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-4",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("text-base leading-none font-semibold", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-5", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-5 pb-4 [.border-t]:pt-4", className)}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
  cardVariants,
}
