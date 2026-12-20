'use client'

import { Button, Card, StatusChip } from '@mirrorline/ui'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type CSSProperties, useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  Info,
  Keyboard,
  Lightbulb,
  Scissors,
  Sparkles,
  Pencil,
  ThumbsDown,
  Undo2,
} from 'lucide-react'

import type {
  DeclineDraftResult,
  ReviseResult,
  UndoResult,
} from '@/app/app/(studio)/review/review-actions'
import type { ApproveDraftResult } from '@/lib/drafts/approve-reply'
import { DECLINE_REASONS, MAX_NOTE, type DeclineReason } from '@/lib/review/decline-reasons'
import {
  KIND_LABEL,
  clearedShare,
  countsByKind,
  type CheckTone,
  type ReviewCheck,
  type ReviewClip,
  type ReviewIdea,
  type ReviewItem,
  type ReviewKind,
  type ReviewPostItem,
} from '@/lib/review/review-kinds'

/**
 * The Review queue (D188): ideas, clips and posts waiting for a person, as one
 * list that can be worked from the keyboard.
 *
 * Motion, all of it off under reduced motion:
 * - cards arrive in a short stagger;
 * - approving shows a gold check over the card, then the card folds shut and
 *   the counts drop — the queue visibly gets shorter, which is the point;
 * - the cleared-today bar grows to its new length;
 * - an empty queue gets a small celebration rather than a grey sentence.
 */

type Filter = 'all' | ReviewKind
type Phase = 'idle' | 'approving' | 'approved' | 'declining' | 'declined' | 'leaving'

const FILTERS: readonly Filter[] = ['all', 'idea', 'clip', 'post']
const APPROVED_HOLD_MS = 900
const LEAVE_MS = 320

type Approve = (id: string) => Promise<ApproveDraftResult>
type Decline = (id: string, reasons: readonly string[], note: string) => Promise<DeclineDraftResult>
type Undo = (id: string) => Promise<UndoResult>
type Revise = (id: string, title: string) => Promise<ReviseResult>

/** How long the Undo bar stays. The database allows two minutes (D192). */
const UNDO_VISIBLE_MS = 15_000

interface LastDecision {
  readonly item: ReviewIdea
  readonly outcome: 'approved' | 'declined'
  readonly index: number
}

export function ReviewBoard({
  items: initialItems,
  clearedToday: initialCleared,
  approveIdea,
  approveClip,
  declineIdea,
  undoDecision,
  reviseTitle,
}: {
  readonly items: readonly ReviewItem[]
  readonly clearedToday: number
  readonly approveIdea: Approve
  readonly approveClip: Approve
  readonly declineIdea: Decline
  readonly undoDecision: Undo
  readonly reviseTitle: Revise
}) {
  const router = useRouter()
  const [items, setItems] = useState<readonly ReviewItem[]>(initialItems)
  const [cleared, setCleared] = useState(initialCleared)
  const [filter, setFilter] = useState<Filter>('all')
  const [phases, setPhases] = useState<Readonly<Record<string, Phase>>>({})
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({})
  const [announcement, setAnnouncement] = useState('')
  const [declineOpen, setDeclineOpen] = useState<string | null>(null)
  const [lastDecision, setLastDecision] = useState<LastDecision | null>(null)
  const [undoError, setUndoError] = useState<string | null>(null)
  const [isUndoing, setIsUndoing] = useState(false)

  // The Undo bar fades after a while; the decision itself stays undoable in
  // the database for two minutes, which a reload of the page cannot reach.
  useEffect(() => {
    if (lastDecision === null) return
    const timer = window.setTimeout(() => setLastDecision(null), UNDO_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [lastDecision])

  const undo = useCallback(async () => {
    if (lastDecision === null) return
    setIsUndoing(true)
    setUndoError(null)
    const result = await undoDecision(lastDecision.item.id)
    setIsUndoing(false)
    if (result.status !== 'undone') {
      setUndoError(result.status === 'refused' ? result.reason : result.message)
      return
    }
    const { item, outcome, index } = lastDecision
    setPhases((p) => ({ ...p, [item.id]: 'idle' }))
    setItems((list) =>
      list.some((entry) => entry.id === item.id)
        ? list
        : [...list.slice(0, index), item, ...list.slice(index)],
    )
    if (outcome === 'approved') setCleared((c) => Math.max(0, c - 1))
    setAnnouncement(`Undone. “${item.title}” is back in the queue.`)
    setLastDecision(null)
    router.refresh()
  }, [lastDecision, router, undoDecision])

  const onRevised = useCallback((id: string, title: string, checks: readonly ReviewCheck[]) => {
    setItems((list) =>
      list.map((entry) =>
        entry.id === id && entry.kind === 'idea'
          ? { ...entry, title, checks, claimWarning: null }
          : entry,
      ),
    )
    setAnnouncement(`Renamed to “${title}”.`)
  }, [])
  const listRef = useRef<HTMLOListElement>(null)

  const counts = countsByKind(items)
  const shown = filter === 'all' ? items : items.filter((item) => item.kind === filter)

  // The card shows its outcome for a beat, then folds shut (D188).
  const leave = useCallback(
    (id: string) => {
      window.setTimeout(() => {
        setPhases((p) => ({ ...p, [id]: 'leaving' }))
        window.setTimeout(() => {
          setItems((list) => list.filter((entry) => entry.id !== id))
          // The sidebar count and Home read the same queue.
          router.refresh()
        }, LEAVE_MS)
      }, APPROVED_HOLD_MS)
    },
    [router],
  )

  const approve = useCallback(
    async (item: ReviewIdea | ReviewClip) => {
      if (phases[item.id] && phases[item.id] !== 'idle') return
      setPhases((p) => ({ ...p, [item.id]: 'approving' }))
      setErrors((e) => ({ ...e, [item.id]: '' }))

      const result = await (item.kind === 'idea' ? approveIdea : approveClip)(item.id)

      if (result.status !== 'approved') {
        setPhases((p) => ({ ...p, [item.id]: 'idle' }))
        setErrors((e) => ({
          ...e,
          [item.id]: result.status === 'refused' ? result.reason : result.message,
        }))
        return
      }

      setPhases((p) => ({ ...p, [item.id]: 'approved' }))
      setAnnouncement(`Approved “${item.title}”.`)
      setCleared((c) => c + 1)
      if (item.kind === 'idea') {
        setUndoError(null)
        setLastDecision({
          item,
          outcome: 'approved',
          index: items.findIndex((entry) => entry.id === item.id),
        })
      }
      leave(item.id)
    },
    [approveClip, approveIdea, items, leave, phases],
  )

  const decline = useCallback(
    async (item: ReviewIdea, reasons: readonly DeclineReason[], note: string) => {
      setPhases((p) => ({ ...p, [item.id]: 'declining' }))
      setErrors((e) => ({ ...e, [item.id]: '' }))
      const result = await declineIdea(item.id, reasons, note)
      if (result.status !== 'declined') {
        setPhases((p) => ({ ...p, [item.id]: 'idle' }))
        setErrors((e) => ({
          ...e,
          [item.id]: result.status === 'refused' ? result.reason : result.message,
        }))
        return
      }
      setDeclineOpen(null)
      setUndoError(null)
      setLastDecision({
        item,
        outcome: 'declined',
        index: items.findIndex((entry) => entry.id === item.id),
      })
      setPhases((p) => ({ ...p, [item.id]: 'declined' }))
      setAnnouncement(`Declined “${item.title}”. Your reasons are saved for the agents.`)
      leave(item.id)
    },
    [declineIdea, items, leave],
  )

  // J / K move between cards; A approves the one in focus.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
      const cards = Array.from(
        listRef.current?.querySelectorAll<HTMLElement>('[data-review-card]') ?? [],
      )
      if (cards.length === 0) return
      const index = cards.findIndex((card) => card.contains(document.activeElement))
      const key = event.key.toLowerCase()
      if (key === 'j' || key === 'k') {
        event.preventDefault()
        const next =
          key === 'j' ? Math.min(cards.length - 1, index + 1) : Math.max(0, index === -1 ? 0 : index - 1)
        cards[next]?.focus()
        cards[next]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
      }
      if (key === 'd' && index !== -1) {
        const id = cards[index]?.dataset.reviewCard
        const item = items.find((entry) => entry.id === id)
        if (item?.kind === 'idea') {
          event.preventDefault()
          setDeclineOpen(item.id)
        }
      }
      if (key === 'a' && index !== -1) {
        const id = cards[index]?.dataset.reviewCard
        const item = items.find((entry) => entry.id === id)
        if (item && (item.kind === 'idea' || (item.kind === 'clip' && item.approvable))) {
          event.preventDefault()
          void approve(item)
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [approve, items])

  const waiting = items.length
  const share = clearedShare(cleared, waiting)

  return (
    <div className="flex flex-col gap-5">
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {/* Progress: what is left and what got done, as one bar. */}
      <Card as="section" aria-labelledby="review-progress" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 id="review-progress" className="m-0 font-heading text-title text-text">
              {waiting === 0 ? 'All caught up' : `${waiting} waiting for you`}
            </h2>
            <p className="m-0 text-caption text-text-muted">
              {cleared === 0 ? 'Nothing approved yet today.' : `${cleared} approved today.`}
            </p>
          </div>
          <p className="m-0 hidden items-center gap-2 text-caption text-text-muted md:flex">
            <Keyboard aria-hidden="true" size={14} />
            <kbd className="machine rounded border border-border px-1">J</kbd>
            <kbd className="machine rounded border border-border px-1">K</kbd> to move,
            <kbd className="machine rounded border border-border px-1">A</kbd> to approve,
            <kbd className="machine rounded border border-border px-1">D</kbd> to decline
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Cleared today"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(share * 100)}
          className="h-1.5 overflow-hidden rounded-full bg-surface-subtle"
        >
          <span
            className="block h-full rounded-full bg-gold-gradient transition-[width] duration-500 ease-out"
            style={{ width: `${Math.round(share * 100)}%` }}
          />
        </div>
      </Card>

      {lastDecision !== null ? (
        <div
          role="status"
          className="review-undo flex flex-wrap items-center gap-3 rounded-lg border border-border bg-ink-900 px-4 py-3 text-label text-on-ink-900"
        >
          {lastDecision.outcome === 'approved' ? (
            <Check aria-hidden="true" size={16} className="text-gold-bright" />
          ) : (
            <ThumbsDown aria-hidden="true" size={16} className="text-on-ink-muted" />
          )}
          <span className="min-w-0 flex-1 truncate">
            {lastDecision.outcome === 'approved' ? 'Approved' : 'Declined'} “{lastDecision.item.title}”
          </span>
          {undoError ? <span className="text-caption text-on-ink-muted">{undoError}</span> : null}
          <button
            type="button"
            onClick={() => void undo()}
            disabled={isUndoing}
            className="press inline-flex min-h-9 items-center gap-1.5 rounded-full border border-gold-500/70 px-3 text-label font-semibold text-gold-bright hover:bg-ink-800"
          >
            <Undo2 aria-hidden="true" size={15} />
            {isUndoing ? 'Undoing…' : 'Undo'}
          </button>
        </div>
      ) : null}

      {/* Filters */}
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {FILTERS.map((key) => {
          const count = key === 'all' ? waiting : counts[key]
          return (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={[
                'press inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-label font-medium transition-colors',
                filter === key
                  ? 'border-gold-500/70 bg-accent-soft/50 text-text'
                  : 'border-border text-text-muted hover:border-border-strong hover:text-text',
              ].join(' ')}
            >
              {key === 'all' ? 'All' : KIND_LABEL[key]}
              <span className="machine text-caption">{count}</span>
            </button>
          )
        })}
      </div>

      {waiting === 0 ? (
        <AllCaughtUp />
      ) : shown.length === 0 ? (
        <Card className="text-body text-text-muted">Nothing of this kind is waiting.</Card>
      ) : (
        <ol ref={listRef} key={filter} className="m-0 flex list-none flex-col gap-4 p-0">
          {shown.map((item, index) => (
            <li
              key={item.id}
              className={[
                'review-item log-in stagger',
                phases[item.id] === 'leaving' ? 'review-item--leaving' : '',
              ].join(' ')}
              style={{ '--index': Math.min(index, 6) } as CSSProperties}
            >
              <div className="min-h-0">
                {item.kind === 'idea' ? (
                  <IdeaCard
                    idea={item}
                    phase={phases[item.id] ?? 'idle'}
                    error={errors[item.id] || null}
                    onApprove={() => void approve(item)}
                    isDeclineOpen={declineOpen === item.id}
                    onToggleDecline={(open) => setDeclineOpen(open ? item.id : null)}
                    onDecline={(reasons, note) => void decline(item, reasons, note)}
                    reviseTitle={reviseTitle}
                    onRevised={onRevised}
                  />
                ) : item.kind === 'clip' ? (
                  <ClipCard
                    clip={item}
                    phase={phases[item.id] ?? 'idle'}
                    error={errors[item.id] || null}
                    onApprove={() => void approve(item)}
                  />
                ) : (
                  <PostCard post={item} />
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */

const PLATFORM_NAMES: Readonly<Record<string, string>> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  youtube: 'YouTube',
  facebook: 'Facebook',
}

function platformName(platform: string): string {
  return PLATFORM_NAMES[platform.toLowerCase()] ?? platform
}

const TONE_ICON: Record<CheckTone, typeof Check> = {
  pass: CheckCircle2,
  warn: AlertTriangle,
  info: Info,
}

const TONE_CLASS: Record<CheckTone, string> = {
  pass: 'border-border text-text',
  warn: 'border-warning/60 bg-warning-soft text-text',
  info: 'border-border text-text-muted',
}

function Checks({ checks }: { readonly checks: readonly ReviewCheck[] }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Checks">
      {checks.map((check) => {
        const Icon = TONE_ICON[check.tone]
        return (
          <li
            key={check.label}
            title={check.detail}
            className={[
              'inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption',
              TONE_CLASS[check.tone],
            ].join(' ')}
          >
            <Icon
              aria-hidden="true"
              size={13}
              className={check.tone === 'pass' ? 'text-success' : check.tone === 'warn' ? 'text-warning' : ''}
            />
            <span className="font-medium">{check.label}</span>
            <span className="sr-only">: {check.detail}</span>
          </li>
        )
      })}
    </ul>
  )
}

function CardShell({
  id,
  phase,
  label,
  children,
}: {
  readonly id: string
  readonly phase: Phase
  readonly label: string
  readonly children: React.ReactNode
}) {
  return (
    <Card
      as="article"
      tabIndex={0}
      data-review-card={id}
      aria-label={label}
      className="relative flex flex-col gap-4 overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-gold-500"
    >
      {children}
      {phase === 'approved' || phase === 'declined' || phase === 'leaving' ? (
        <div
          aria-hidden="true"
          className="review-approved absolute inset-0 flex items-center justify-center gap-3 bg-surface/90"
        >
          {phase === 'declined' ? (
            <>
              <span className="review-approved__ring inline-flex size-12 items-center justify-center rounded-full border-2 border-border-strong text-text-muted">
                <ThumbsDown size={22} strokeWidth={2.5} />
              </span>
              <span className="flex flex-col">
                <span className="font-heading text-title text-text">Declined</span>
                <span className="text-caption text-text-muted">Noted for the agents</span>
              </span>
            </>
          ) : (
            <>
              <span className="review-approved__ring inline-flex size-12 items-center justify-center rounded-full bg-gold-gradient text-ink-900">
                <Check size={26} strokeWidth={3} />
              </span>
              <span className="font-heading text-title text-text">Approved</span>
            </>
          )}
        </div>
      ) : null}
    </Card>
  )
}

function ApproveRow({
  phase,
  error,
  label,
  onApprove,
  note,
  secondary = null,
}: {
  readonly phase: Phase
  readonly error: string | null
  readonly label: string
  readonly onApprove: () => void
  readonly note: string
  readonly secondary?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={onApprove} disabled={phase !== 'idle'}>
          <Check aria-hidden="true" size={16} />
          {phase === 'approving' ? 'Approving…' : label}
        </Button>
        {secondary}
        <span className="text-caption text-text-muted">{note}</span>
      </div>
      {error ? (
        <p role="alert" className="m-0 text-caption text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function IdeaCard({
  idea,
  phase,
  error,
  onApprove,
  isDeclineOpen,
  onToggleDecline,
  onDecline,
  reviseTitle,
  onRevised,
}: {
  readonly idea: ReviewIdea
  readonly phase: Phase
  readonly error: string | null
  readonly onApprove: () => void
  readonly isDeclineOpen: boolean
  readonly onToggleDecline: (open: boolean) => void
  readonly onDecline: (reasons: readonly DeclineReason[], note: string) => void
  readonly reviseTitle: Revise
  readonly onRevised: (id: string, title: string, checks: readonly ReviewCheck[]) => void
}) {
  return (
    <CardShell id={idea.id} phase={phase} label={`Video idea: ${idea.title}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 text-caption font-semibold tracking-wide text-primary uppercase dark:text-accent">
            <Lightbulb aria-hidden="true" size={13} /> Video idea
            {idea.evidence ? <span className="font-normal normal-case text-text-muted">· {idea.evidence.formatName}</span> : null}
          </span>
          <TitleEditor
            id={idea.id}
            title={idea.title}
            disabled={phase !== 'idle'}
            reviseTitle={reviseTitle}
            onRevised={onRevised}
          />
        </div>
        <StatusChip status="needs-review" />
      </div>

      {idea.claimWarning ? (
        <p className="m-0 flex items-start gap-2 rounded-lg border border-warning/60 bg-warning-soft px-3 py-2 text-caption text-text">
          <AlertTriangle aria-hidden="true" size={15} className="mt-0.5 shrink-0 text-warning" />
          <span>
            <strong>Says “{idea.claimWarning.toLowerCase()}”.</strong> An absolute like this can
            mislead viewers and is hard to stand behind. Use the pencil to reword the title, or
            decline it.
          </span>
        </p>
      ) : null}

      {idea.hook ? (
        <blockquote className="m-0 border-l-2 border-gold-500 pl-4 font-heading text-body text-text italic">
          “{idea.hook}”
        </blockquote>
      ) : null}

      {idea.beats.length > 0 || idea.footage.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {idea.beats.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h4 className="m-0 text-caption font-semibold text-text-muted">The beats</h4>
              <ol className="m-0 flex list-none flex-col gap-2 p-0">
                {idea.beats.map((beat, index) => (
                  <li key={`${beat.label}-${index}`} className="flex gap-2.5 text-label font-normal text-text">
                    <span className="machine inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-border text-[0.65rem] text-text-muted">
                      {index + 1}
                    </span>
                    <span>
                      <span className="font-semibold">{beat.label}.</span> {beat.text}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          {idea.footage.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h4 className="m-0 inline-flex items-center gap-1.5 text-caption font-semibold text-text-muted">
                <Camera aria-hidden="true" size={13} /> What you’ll film
              </h4>
              <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-label font-normal text-text">
                {idea.footage.map((shot) => (
                  <li key={shot}>{shot}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {idea.evidence?.whyItWorks || idea.evidence?.exampleUrl ? (
        <div className="flex flex-col gap-1 rounded-lg bg-surface-subtle px-3 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-text-muted">
            <Sparkles aria-hidden="true" size={13} /> Why this format
          </span>
          {idea.evidence.whyItWorks ? (
            <p className="m-0 text-label font-normal text-text">{idea.evidence.whyItWorks}</p>
          ) : null}
          {idea.evidence.exampleUrl ? (
            <a
              href={idea.evidence.exampleUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-caption font-medium text-primary underline-offset-4 hover:underline dark:text-accent"
            >
              See a real example
              {idea.evidence.examplePlatform ? ` on ${platformName(idea.evidence.examplePlatform)}` : ''}
              <ArrowUpRight aria-hidden="true" size={13} />
            </a>
          ) : null}
        </div>
      ) : null}

      <Checks checks={idea.checks} />

      {isDeclineOpen ? (
        <DeclinePanel
          busy={phase === 'declining'}
          suggested={idea.claimWarning ? 'claim-too-strong' : null}
          error={error}
          onCancel={() => onToggleDecline(false)}
          onSubmit={onDecline}
        />
      ) : (
        <ApproveRow
          phase={phase}
          error={error}
          label="Approve to film"
          note="Marks it ready to film. Nothing is posted."
          onApprove={onApprove}
          secondary={
            <Button variant="secondary" onClick={() => onToggleDecline(true)} disabled={phase !== 'idle'}>
              <ThumbsDown aria-hidden="true" size={16} />
              {/* "Decline", not "Not for me": Vlad looked for the word and
                  did not find it. The button names the action. */}
              Decline
            </Button>
          }
        />
      )}
    </CardShell>
  )
}

/**
 * The "no", with its "why" (D189). One tap per reason, an optional note in
 * the client's words, and the reason the claim check found pre-selected when
 * there is one — it is the likeliest answer, not a decision made for them.
 */
function DeclinePanel({
  busy,
  suggested,
  error,
  onCancel,
  onSubmit,
}: {
  readonly busy: boolean
  readonly suggested: DeclineReason | null
  readonly error: string | null
  readonly onCancel: () => void
  readonly onSubmit: (reasons: readonly DeclineReason[], note: string) => void
}) {
  const [picked, setPicked] = useState<readonly DeclineReason[]>(suggested ? [suggested] : [])
  const [note, setNote] = useState('')
  const canSend = picked.length > 0 || note.trim() !== ''
  const noteId = useId()

  return (
    <div className="review-decline flex flex-col gap-3 rounded-lg border border-border bg-surface-subtle p-4">
      <p className="m-0 text-label font-semibold text-text">Why not this one?</p>
      <p className="m-0 -mt-2 text-caption text-text-muted">
        Your answer is kept with your account so the agents learn what fits you.
      </p>
      <div role="group" aria-label="Reasons" className="flex flex-wrap gap-2">
        {DECLINE_REASONS.map((reason) => {
          const on = picked.includes(reason.key)
          return (
            <button
              key={reason.key}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setPicked((list) => (on ? list.filter((k) => k !== reason.key) : [...list, reason.key]))
              }
              className={[
                'press inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-caption font-medium transition-colors',
                on
                  ? 'border-gold-500 bg-accent-soft text-text'
                  : 'border-border bg-surface text-text-muted hover:border-border-strong hover:text-text',
              ].join(' ')}
            >
              {on ? <Check aria-hidden="true" size={13} strokeWidth={3} /> : null}
              {reason.label}
            </button>
          )
        })}
      </div>
      <label htmlFor={noteId} className="text-caption font-medium text-text-muted">
        Anything else? (optional)
      </label>
      <textarea
        id={noteId}
        value={note}
        maxLength={MAX_NOTE}
        rows={2}
        onChange={(event) => setNote(event.target.value)}
        placeholder="e.g. We don’t offer that service, or this isn’t how we work."
        className="w-full rounded-md border border-border bg-surface px-3 py-2 text-label text-text"
      />
      {error ? (
        <p role="alert" className="m-0 text-caption text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" disabled={!canSend || busy} onClick={() => onSubmit(picked, note)}>
          {busy ? 'Saving…' : 'Decline this idea'}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/**
 * Reword the title before approving (D192). The pencil opens the title in
 * place; Save sends it through the same Originality Gate and claim check the
 * agent's own ideas pass, on the server, and only a passing title is stored.
 */
function TitleEditor({
  id,
  title,
  disabled,
  reviseTitle,
  onRevised,
}: {
  readonly id: string
  readonly title: string
  readonly disabled: boolean
  readonly reviseTitle: Revise
  readonly onRevised: (id: string, title: string, checks: readonly ReviewCheck[]) => void
}) {
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(title)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()

  if (!editing) {
    return (
      <div className="flex items-start gap-2">
        <h3 className="m-0 font-heading text-title text-text">{title}</h3>
        <button
          type="button"
          onClick={() => {
            setValue(title)
            setError(null)
            setEditing(true)
          }}
          disabled={disabled}
          aria-label={`Reword the title “${title}”`}
          className="press mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-subtle hover:text-text"
        >
          <Pencil aria-hidden="true" size={15} />
        </button>
      </div>
    )
  }

  const save = async () => {
    setBusy(true)
    setError(null)
    const result = await reviseTitle(id, value)
    setBusy(false)
    if (result.status === 'revised') {
      onRevised(id, result.title, result.checks)
      setEditing(false)
      return
    }
    setError(result.status === 'refused' ? result.reason : result.message)
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-caption font-medium text-text-muted">
        New title
      </label>
      <input
        id={inputId}
        value={value}
        maxLength={140}
        autoFocus
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') void save()
          if (event.key === 'Escape') setEditing(false)
        }}
        className="w-full rounded-md border border-border bg-surface px-3 py-2 font-heading text-title text-text"
      />
      {error ? (
        <p role="alert" className="m-0 text-caption text-danger">
          {error}
        </p>
      ) : (
        <p className="m-0 text-caption text-text-muted">
          Checked for originality and absolute claims before it is saved.
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => void save()} disabled={busy || value.trim() === ''}>
          {busy ? 'Checking…' : 'Save title'}
        </Button>
        <Button variant="secondary" onClick={() => setEditing(false)} disabled={busy}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function ClipCard({
  clip,
  phase,
  error,
  onApprove,
}: {
  readonly clip: ReviewClip
  readonly phase: Phase
  readonly error: string | null
  readonly onApprove: () => void
}) {
  return (
    <CardShell id={clip.id} phase={phase} label={`Clip: ${clip.title}`}>
      <div className="flex gap-4">
        <span
          aria-hidden="true"
          className="relative block h-32 w-[72px] shrink-0 overflow-hidden rounded-md bg-ink-900 ring-1 ring-border"
        >
          {clip.posterUrl ? (
            <Image src={clip.posterUrl} alt="" fill unoptimized sizes="72px" className="object-cover" />
          ) : null}
          <span className="absolute top-0 left-0 inline-flex items-center gap-1 rounded-br-md bg-gold-gradient px-1.5 py-0.5 text-[0.6rem] leading-3 font-bold text-ink-900 uppercase">
            <Scissors size={10} strokeWidth={2.5} /> Clip
          </span>
          {clip.durationLabel ? (
            <span className="machine absolute right-1 bottom-1 rounded-sm bg-ink-900/85 px-1 text-[0.6rem] text-on-ink-900">
              {clip.durationLabel}
            </span>
          ) : null}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className="m-0 font-heading text-title text-text">{clip.title}</h3>
            <StatusChip status={clip.approvable ? 'needs-review' : 'blocked'} />
          </div>
          <Checks checks={clip.checks} />
          {clip.findings.length > 0 ? (
            <ul className="m-0 flex flex-col gap-1 pl-5 text-caption text-text">
              {clip.findings.map((finding) => (
                <li key={finding}>{finding}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      {clip.approvable ? (
        <ApproveRow
          phase={phase}
          error={error}
          label="Approve clip"
          note="Ready to schedule. Nothing is posted yet."
          onApprove={onApprove}
        />
      ) : (
        <div className="border-t border-border pt-3">
          <Button asChild variant="secondary">
            <Link href="/app/upload">Open in Upload</Link>
          </Button>
        </div>
      )}
    </CardShell>
  )
}

function PostCard({ post }: { readonly post: ReviewPostItem }) {
  return (
    <CardShell id={post.id} phase="idle" label={`Post: ${post.title}`}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-[200px] flex-1 flex-col gap-0.5">
          <span className="text-caption font-semibold tracking-wide text-text-muted uppercase">
            Post
          </span>
          <h3 className="m-0 font-heading text-title text-text">{post.title}</h3>
          <span className="text-caption text-text-muted">
            {post.platformLabel} · {post.whenLabel}
          </span>
        </div>
        <Button asChild variant="secondary">
          <Link href="/app/calendar">Review in calendar</Link>
        </Button>
      </div>
    </CardShell>
  )
}

function AllCaughtUp() {
  return (
    <Card className="review-celebrate relative flex flex-col items-center gap-3 overflow-hidden py-12 text-center">
      <span aria-hidden="true" className="review-celebrate__burst" />
      <span className="review-approved__ring inline-flex size-16 items-center justify-center rounded-full bg-gold-gradient text-ink-900">
        <Check size={34} strokeWidth={3} />
      </span>
      <h2 className="m-0 font-heading text-title text-text">Nothing is waiting on you</h2>
      <p className="m-0 max-w-md text-body text-text-muted">
        New ideas arrive after a Niche Scan, and new clips after an upload. We’ll count them here
        and in the sidebar.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild variant="secondary">
          <Link href="/app/trends">Run a Niche Scan</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/app/upload">Upload a video</Link>
        </Button>
      </div>
    </Card>
  )
}
