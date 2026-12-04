/**
 * One disclosure, used everywhere something collapses.
 *
 * ## Native `<details>`, and not a choice we are free to revisit
 *
 * `report-briefs.tsx` picked a native `<details>` over a JavaScript accordion
 * and `globals.css` then spent twenty lines making it print open — two rules,
 * because engines disagree about how a closed `<details>` hides its content.
 * Those rules are selectors on `[data-print-region] details`. A div-and-state
 * accordion would match none of them and would put a brief on paper with its
 * shot list missing, which is the exact failure that CSS was written to fix.
 *
 * So the element stays `<details>`. What this component adds is the part that
 * was never designed: a chevron that matches the icon set, a summary that is
 * one target rather than a word with a triangle beside it, and a collapsed
 * summary slot, so three surfaces stop inventing their own.
 *
 * ## No hooks, on purpose
 *
 * There is no `useState` here and no `'use client'`. The open state belongs to
 * the caller, and the two callers want different things:
 *
 *   - `report-briefs` wants **initial only** — `defaultOpen`, rendered once as
 *     the `open` attribute, after which the browser owns it. No re-render, no
 *     React, nothing to go out of sync.
 *   - `client-profile-form` wants **control**, because it re-renders on save.
 *     A prop-driven `open` derived from "is the profile empty" once slammed
 *     the panel shut on whoever had just pressed Save, taking the confirmation
 *     message with it. It keeps its own state and passes `open` and
 *     `onToggle`; this component holds no opinion about either.
 *
 * Keeping the state out means this file renders on the server, so a future
 * server-component caller does not have to become a client boundary to
 * collapse a section.
 *
 * ## The chevron is decoration, three times over
 *
 * It is `aria-hidden`: a native `<summary>` already announces its expanded
 * state, and an icon that repeats it is a second announcement of the same
 * fact. It carries `data-print-hide`, so the existing print rule removes it —
 * "a disclosure triangle on paper is an instruction the reader cannot follow".
 * And its rotation is driven by `--duration-dropdown`, which `theme.css`
 * collapses to `0.01ms` under `prefers-reduced-motion: reduce`, so stillness
 * is inherited from the root rather than re-decided here.
 *
 * ## Nothing interactive goes in the summary
 *
 * A button inside a `<summary>` is two controls in one tab stop: the click
 * lands on whichever the browser decides, and the keyboard reaches one of
 * them. So `action` is text — "Edit" — and the summary itself is the control.
 */

import { ChevronDown } from 'lucide-react'
import type * as React from 'react'

import { cn } from '../cn'

export interface DisclosureProps {
  /** The heading. Carries the action word where there is one — see `action`. */
  readonly title: React.ReactNode
  /**
   * What the section says while closed.
   *
   * The thing worth keeping from the profile form: a closed panel that lists
   * what is in it is reference, and a closed panel that says nothing is a
   * mystery with a triangle on it.
   */
  readonly summary?: React.ReactNode
  /**
   * A trailing word on the summary row, such as "Edit".
   *
   * **Text, never a control.** See the note above about tab stops.
   */
  readonly action?: React.ReactNode
  /** Initial state for a caller that does not want to own it. */
  readonly defaultOpen?: boolean
  /** Controlled state, for a caller that re-renders. Wins over `defaultOpen`. */
  readonly open?: boolean
  readonly onToggle?: (open: boolean) => void
  readonly children: React.ReactNode
  readonly className?: string
  readonly summaryClassName?: string
  /**
   * Typography for the title, where the default is wrong for the surface.
   *
   * `cn` is `twMerge`, so a `text-meta` passed here beats the `text-label`
   * below rather than fighting it in the class list. The report's filming
   * notes are a card sub-heading, not a panel heading, and before the shared
   * component existed they said so in their own markup.
   */
  readonly titleClassName?: string
}

export function Disclosure({
  title,
  summary,
  action,
  defaultOpen,
  open,
  onToggle,
  children,
  className,
  summaryClassName,
  titleClassName,
}: DisclosureProps) {
  return (
    <details
      className={cn('rounded-lg border border-border bg-surface', className)}
      open={open ?? defaultOpen}
      onToggle={onToggle ? (event) => onToggle(event.currentTarget.open) : undefined}
    >
      <summary
        className={cn(
          // `disclosure-summary` carries the marker reset, in CSS, because
          // `::-webkit-details-marker` and `::marker` are not reachable from a
          // utility class.
          'disclosure-summary flex cursor-pointer items-center gap-x-3 gap-y-1 px-5 py-4',
          // The whole row is the target, not just the words in it.
          'w-full',
          summaryClassName,
        )}
      >
        <span
          className={cn(
            'flex flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-label font-semibold text-text',
            titleClassName,
          )}
        >
          {title}
          {summary ? (
            <span className="font-body text-meta font-normal text-text-muted">{summary}</span>
          ) : null}
        </span>

        {action ? (
          <span className="shrink-0 text-meta font-normal text-text-muted">{action}</span>
        ) : null}

        <ChevronDown aria-hidden className="disclosure-chevron size-4 shrink-0 text-text-muted" data-print-hide />
      </summary>

      {children}
    </details>
  )
}
