import type { ReactNode } from "react"
import { CheckIcon, XIcon } from "lucide-react"

import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

/** "todo" is a plain numbered instruction; the others report progress. */
export type StepState = "done" | "current" | "busy" | "error" | "upcoming" | "todo"

export interface Step {
  title: ReactNode
  state: StepState
  /** Only shown by the vertical stepper. */
  content?: ReactNode
}

const isActive = (state: StepState) => state === "current" || state === "busy" || state === "error"

function StepIndicator({ state, number }: { state: StepState; number: number }) {
  return (
    <span
      data-slot="step-indicator"
      data-state={state}
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold tabular-nums",
        state === "done" && "border-primary bg-primary/15 text-primary",
        (state === "current" || state === "busy") && "border-primary bg-primary text-primary-foreground",
        state === "error" && "border-destructive text-destructive",
        state === "upcoming" && "border-input text-muted-foreground",
        state === "todo" && "border-primary text-primary"
      )}
    >
      {state === "done" ? <CheckIcon className="size-4" aria-hidden />
        : state === "busy" ? <Spinner size="sm" />
        : state === "error" ? <XIcon className="size-4" aria-hidden />
        : number}
    </span>
  )
}

/** Where the user is in the whole task. */
export function Stepper({ steps, label, className }: { steps: Step[]; label: string; className?: string }) {
  return (
    <ol data-slot="stepper" aria-label={label} className={cn("flex items-center", className)}>
      {steps.map(({ title, state }, index) => (
        <li
          key={index}
          aria-current={isActive(state) ? "step" : undefined}
          className={cn("flex min-w-0 items-center gap-2", index > 0 && "flex-1")}
        >
          {index > 0 && <span aria-hidden className={cn("mx-2 h-0.5 min-w-3 flex-1 rounded-full", state === "upcoming" ? "bg-border" : "bg-primary")} />}
          <StepIndicator state={state} number={index + 1} />
          <span className={cn("truncate text-sm", isActive(state) ? "font-semibold" : "text-muted-foreground")}>{title}</span>
        </li>
      ))}
    </ol>
  )
}

/** Instructions or a short process, with what to do next to the step it belongs to. */
export function VerticalStepper({ steps, className }: { steps: Step[]; className?: string }) {
  return (
    <ol data-slot="stepper" className={cn("flex flex-col", className)}>
      {steps.map(({ title, state, content }, index) => (
        <li key={index} aria-current={isActive(state) ? "step" : undefined} className="flex gap-3">
          <div className="flex flex-col items-center">
            <StepIndicator state={state} number={index + 1} />
            {index < steps.length - 1 && <span aria-hidden className={cn("my-1 w-0.5 flex-1 rounded-full", state === "done" ? "bg-primary" : "bg-border")} />}
          </div>
          <div className={cn("min-w-0 flex-1 space-y-2 pt-1", index < steps.length - 1 && "pb-5")}>
            <p className={cn("text-sm leading-snug font-medium", state === "upcoming" && "font-normal text-muted-foreground")}>{title}</p>
            {content && <div className="space-y-3 text-sm text-muted-foreground">{content}</div>}
          </div>
        </li>
      ))}
    </ol>
  )
}
