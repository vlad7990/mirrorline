'use client'

import { Button, Card, cn } from '@mirrorline/ui'
import { FileText, Globe, ImageIcon, Link2, ListChecks, Loader2, Sparkles, Trash2, Upload, Wand2, X } from 'lucide-react'
import { useActionState, useMemo, useRef, useState, useTransition, type CSSProperties } from 'react'

import type { BrandActionState } from '@/lib/brand-builder/action-state'
import { CAPTION_LABEL } from '@/lib/brand-kit/kit'
import type { BrandDraft } from '@/lib/brand-builder/draft'
import { QUESTION_STEPS, REFERENCE_STEP, type Answers, type Question } from '@/lib/brand-builder/questionnaire'
import type { BrandSource } from '@/lib/brand-builder/sources'

/**
 * The Brand Builder (D219): the agent that writes the brand kit.
 *
 * Four ways in — the client's own links, their files, a questionnaire, and
 * someone else's site or images as a reference — then one Build, a draft
 * with a reason beside every choice, up to three follow-up questions, and
 * Apply for only the parts the client ticks. Nothing reaches the kit, or any
 * agent, before Apply.
 */

type Action = (state: BrandActionState, formData: FormData) => Promise<BrandActionState>

export interface BrandBuilderActions {
  readonly addLink: Action
  readonly addFile: Action
  readonly saveAnswers: Action
  readonly build: Action
  readonly apply: Action
  readonly removeSource: (id: string) => Promise<BrandActionState>
  readonly discard: () => Promise<BrandActionState>
}

const IDLE: BrandActionState = { status: 'idle', message: '' }
type Tab = 'links' | 'files' | 'questions' | 'reference'

const TABS: { id: Tab; label: string; icon: typeof Globe; blurb: string }[] = [
  { id: 'links', label: 'Your links', icon: Globe, blurb: 'Your website and social profiles' },
  { id: 'files', label: 'Your files', icon: Upload, blurb: 'Decks, documents, brand guides, images' },
  { id: 'questions', label: 'Questionnaire', icon: ListChecks, blurb: 'About 15 quick questions' },
  { id: 'reference', label: 'A reference you like', icon: Sparkles, blurb: 'Someone else’s site or images' },
]

export function BrandBuilder({
  sources,
  answers,
  draft,
  draftAt,
  canEdit,
  available,
  actions,
}: {
  readonly sources: readonly BrandSource[]
  readonly answers: Answers
  readonly draft: BrandDraft | null
  readonly draftAt: string | null
  readonly canEdit: boolean
  readonly available: boolean
  readonly actions: BrandBuilderActions
}) {
  const [tab, setTab] = useState<Tab>('links')
  const [buildState, build, building] = useActionState(actions.build, IDLE)
  const answeredCount = Object.keys(answers).filter((key) => key !== 'followUps').length
  const ownSources = sources.filter((source) => source.kind === 'link' || source.kind === 'file')
  const references = sources.filter((source) => source.kind === 'reference-link' || source.kind === 'reference-file')

  if (!available) {
    return (
      <Card as="section" aria-labelledby="builder-heading" className="flex flex-col gap-2 p-5" data-testid="brand-builder">
        <BuilderTitle />
        <p className="m-0 text-meta text-text-muted">
          The Brand Builder switches on with the next database update. Until then the kit below shows what is already
          set.
        </p>
      </Card>
    )
  }

  return (
    <Card as="section" aria-labelledby="builder-heading" className="builder-card relative flex flex-col gap-5 overflow-hidden p-0" data-testid="brand-builder">
      <div className="builder-glow pointer-events-none absolute -right-24 -top-24 size-72 rounded-full" aria-hidden="true" />
      <div className="relative flex flex-col gap-1.5 px-5 pt-5">
        <BuilderTitle />
        <p className="m-0 max-w-3xl text-meta text-text-muted">
          Give it anything you have — your site, a deck, a brand guide, a few answers, or a brand you admire — and it
          writes your kit: colours, fonts, caption style, voice and words, with the reason for each choice. It asks a
          few questions where it is unsure. Nothing is used until you apply it.
        </p>
      </div>

      <div className="relative px-5">
        <div aria-label="Ways to give the Brand Builder material" className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" role="tablist">
          {TABS.map((item) => {
            const Icon = item.icon
            const count =
              item.id === 'links'
                ? sources.filter((source) => source.kind === 'link').length
                : item.id === 'files'
                  ? sources.filter((source) => source.kind === 'file').length
                  : item.id === 'questions'
                    ? answeredCount
                    : references.length
            return (
              <button
                aria-controls={`builder-panel-${item.id}`}
                aria-selected={tab === item.id}
                className={cn(
                  'press flex items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                  tab === item.id ? 'border-primary bg-surface-subtle dark:border-accent' : 'border-border hover:border-text-muted',
                )}
                id={`builder-tab-${item.id}`}
                key={item.id}
                onClick={() => setTab(item.id)}
                role="tab"
                type="button"
              >
                <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', tab === item.id ? 'bg-accent-soft text-on-accent-soft' : 'bg-surface-subtle text-text')}>
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-meta font-semibold text-text">
                    {item.label}
                    {count > 0 ? <span className="ms-1.5 rounded-full bg-success-soft px-1.5 text-caption text-on-success-soft">{count}</span> : null}
                  </span>
                  <span className="text-caption text-text-muted">{item.blurb}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div aria-labelledby={`builder-tab-${tab}`} className="relative px-5" id={`builder-panel-${tab}`} role="tabpanel">
        {tab === 'links' ? <LinkForm action={actions.addLink} canEdit={canEdit} reference={false} /> : null}
        {tab === 'files' ? <FileForm action={actions.addFile} canEdit={canEdit} reference={false} /> : null}
        {tab === 'questions' ? <Questionnaire action={actions.saveAnswers} answers={answers} canEdit={canEdit} /> : null}
        {tab === 'reference' ? (
          <div className="flex flex-col gap-4">
            <p className="m-0 rounded-md bg-surface-subtle px-3 py-2 text-caption text-text-muted">
              A reference is read for its feel only. The Brand Builder never copies its name, logo, slogans or exact
              colours — it translates what you like into choices of your own.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <LinkForm action={actions.addLink} canEdit={canEdit} reference />
              <FileForm action={actions.addFile} canEdit={canEdit} reference />
            </div>
            <Questionnaire action={actions.saveAnswers} answers={answers} canEdit={canEdit} steps={[REFERENCE_STEP]} />
          </div>
        ) : null}
      </div>

      {sources.length > 0 ? (
        <div className="relative flex flex-col gap-2 px-5">
          <h3 className="m-0 text-caption font-semibold uppercase tracking-[0.06em] text-text-muted">What it will read</h3>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {[...ownSources, ...references].map((source, index) => (
              <SourceChip canEdit={canEdit} index={index} key={source.id} remove={actions.removeSource} source={source} />
            ))}
          </ul>
        </div>
      ) : null}

      <form action={build} className="relative flex flex-col gap-2 border-t border-border bg-surface-subtle/50 px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!canEdit || building} type="submit" variant="primary">
            {building ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Wand2 aria-hidden="true" className="size-4" />}
            {building ? 'Building your kit…' : draft ? 'Build it again' : 'Build my kit'}
          </Button>
          <span className="text-caption text-text-muted">
            {sources.length} {sources.length === 1 ? 'source' : 'sources'} · {answeredCount} {answeredCount === 1 ? 'answer' : 'answers'} · usually one to three minutes, counted in your monthly AI cap
          </span>
        </div>
        {building ? <BuildingLine sources={sources} answered={answeredCount} /> : null}
        {buildState.status !== 'idle' ? (
          <span className={cn('text-meta', buildState.status === 'error' ? 'text-danger' : 'text-success')} role="status">
            {buildState.message}
          </span>
        ) : null}
      </form>

      {draft ? <DraftReview actions={actions} canEdit={canEdit} draft={draft} draftAt={draftAt} /> : null}
    </Card>
  )
}

function BuilderTitle() {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="builder-badge grid size-10 place-items-center rounded-full bg-accent-soft text-on-accent-soft">
        <Wand2 className="size-5" />
      </span>
      <div className="flex flex-col">
        <span className="text-caption font-semibold uppercase tracking-[0.06em] text-text-muted">AI agent</span>
        <h2 className="m-0 font-heading text-title text-text" id="builder-heading">
          Brand Builder
        </h2>
      </div>
    </div>
  )
}

/** While it works: what it is actually reading, not a fake progress bar. */
function BuildingLine({ sources, answered }: { readonly sources: readonly BrandSource[]; readonly answered: number }) {
  const items = [
    ...sources.map((source) => (source.kind.startsWith('reference') ? `the feel of ${source.label}` : source.label)),
    answered > 0 ? `${answered} answers` : null,
  ].filter((item): item is string => Boolean(item))
  return (
    <div className="flex flex-wrap items-center gap-2 text-caption text-text-muted" role="status">
      <span className="builder-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      Reading {items.slice(0, 4).join(', ')}
      {items.length > 4 ? ` and ${items.length - 4} more` : ''}, then writing your kit.
    </div>
  )
}

function SourceChip({
  source,
  index,
  canEdit,
  remove,
}: {
  readonly source: BrandSource
  readonly index: number
  readonly canEdit: boolean
  readonly remove: (id: string) => Promise<BrandActionState>
}) {
  const [pending, start] = useTransition()
  const reference = source.kind.startsWith('reference')
  const Icon = source.kind.endsWith('link') ? Link2 : source.mime?.startsWith('image/') ? ImageIcon : FileText
  return (
    <li
      className={cn(
        'chip-in inline-flex items-center gap-1.5 rounded-full border py-1 pe-1 ps-3 text-meta',
        reference ? 'border-dashed border-accent text-text' : 'border-border text-text',
        pending && 'opacity-50',
      )}
      style={{ '--index': index } as CSSProperties}
    >
      <Icon aria-hidden="true" className="size-3.5 text-text-muted" />
      <span className="max-w-[14rem] truncate">{source.label}</span>
      {reference ? <span className="rounded-full bg-accent-soft px-1.5 text-caption text-on-accent-soft">reference</span> : null}
      {canEdit ? (
        <button
          aria-label={`Remove ${source.label}`}
          className="grid size-7 place-items-center rounded-full hover:bg-surface-subtle"
          disabled={pending}
          onClick={() => start(async () => void (await remove(source.id)))}
          type="button"
        >
          <X aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
    </li>
  )
}

function LinkForm({ action, reference, canEdit }: { readonly action: Action; readonly reference: boolean; readonly canEdit: boolean }) {
  const [state, submit, pending] = useActionState(action, IDLE)
  const form = useRef<HTMLFormElement>(null)
  return (
    <form
      action={async (data) => {
        await submit(data)
        form.current?.reset()
      }}
      className="flex flex-col gap-2"
      ref={form}
    >
      <label className="text-meta font-medium text-text" htmlFor={reference ? 'ref-url' : 'own-url'}>
        {reference ? 'A website you like' : 'Your website or a social profile'}
      </label>
      <div className="flex gap-2">
        <input
          className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-meta text-text"
          disabled={!canEdit}
          id={reference ? 'ref-url' : 'own-url'}
          inputMode="url"
          name="url"
          placeholder={reference ? 'e.g. a brand whose look you admire' : 'e.g. spikauto.com or instagram.com/yourname'}
          required
        />
        <input name="reference" type="hidden" value={reference ? 'yes' : 'no'} />
        <Button disabled={!canEdit || pending} type="submit" variant="secondary">
          Add
        </Button>
      </div>
      <span className="text-caption text-text-muted">
        {reference
          ? 'Only its style is read.'
          : 'Websites are read by search. Social profiles are noted but never scraped — your handle tells the agent where you post.'}
      </span>
      {state.status === 'error' ? (
        <span className="text-caption text-danger" role="alert">
          {state.message}
        </span>
      ) : null}
    </form>
  )
}

function FileForm({ action, reference, canEdit }: { readonly action: Action; readonly reference: boolean; readonly canEdit: boolean }) {
  const [state, submit, pending] = useActionState(action, IDLE)
  const [over, setOver] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = reference ? 'ref-file' : 'own-file'
  return (
    <form action={submit} className="flex flex-col gap-2" ref={form}>
      <span className="text-meta font-medium text-text">{reference ? 'Images you like' : 'Your files'}</span>
      <label
        className={cn(
          'flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors',
          over ? 'border-primary bg-surface-subtle dark:border-accent' : 'border-border hover:border-text-muted',
          !canEdit && 'pointer-events-none opacity-60',
        )}
        htmlFor={id}
        onDragLeave={() => setOver(false)}
        onDragOver={(event) => {
          event.preventDefault()
          setOver(true)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setOver(false)
          const file = event.dataTransfer.files[0]
          if (file && input.current) {
            const transfer = new DataTransfer()
            transfer.items.add(file)
            input.current.files = transfer.files
            form.current?.requestSubmit()
          }
        }}
      >
        {pending ? <Loader2 aria-hidden="true" className="size-6 animate-spin text-text-muted" /> : <Upload aria-hidden="true" className="size-6 text-text-muted" />}
        <span className="text-meta text-text">{pending ? 'Uploading…' : 'Drop a file here, or choose one'}</span>
        <span className="text-caption text-text-muted">
          {reference ? 'PNG, JPG or WebP · up to 10 MB' : 'PDF, PowerPoint, Word, text or images · up to 10 MB'}
        </span>
      </label>
      <input
        accept={reference ? 'image/png,image/jpeg,image/webp' : '.pdf,.pptx,.docx,.txt,.md,image/png,image/jpeg,image/webp'}
        className="sr-only"
        disabled={!canEdit}
        id={id}
        name="file"
        onChange={() => form.current?.requestSubmit()}
        ref={input}
        type="file"
      />
      <input name="reference" type="hidden" value={reference ? 'yes' : 'no'} />
      {state.status !== 'idle' ? (
        <span className={cn('text-caption', state.status === 'error' ? 'text-danger' : 'text-success')} role="status">
          {state.message}
        </span>
      ) : null}
    </form>
  )
}

function Questionnaire({
  answers,
  action,
  canEdit,
  steps = QUESTION_STEPS,
}: {
  readonly answers: Answers
  readonly action: Action
  readonly canEdit: boolean
  readonly steps?: typeof QUESTION_STEPS
}) {
  const [values, setValues] = useState<Record<string, string | readonly string[] | number>>(() => ({ ...answers }))
  const [stepIndex, setStepIndex] = useState(0)
  const [state, submit, pending] = useActionState(action, IDLE)
  const step = steps[stepIndex] ?? steps[0]
  const total = steps.reduce((sum, item) => sum + item.questions.length, 0)
  const answered = steps.flatMap((item) => item.questions).filter((question) => {
    const value = values[question.id]
    return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== ''
  }).length
  const payload = useMemo(() => JSON.stringify({ ...answers, ...values }), [answers, values])
  if (!step) return null
  const last = stepIndex === steps.length - 1

  return (
    <form action={submit} className="flex flex-col gap-4">
      <input name="answers" type="hidden" value={payload} />
      {steps.length > 1 ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-caption text-text-muted">
            <span>
              Step {stepIndex + 1} of {steps.length} · {step.title}
            </span>
            <span>
              {answered} of {total} answered
            </span>
          </div>
          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-neutral-soft">
            <div className="h-full rounded-full bg-primary transition-[width] duration-500 dark:bg-accent" style={{ width: `${(answered / total) * 100}%` }} />
          </div>
        </div>
      ) : null}

      <fieldset className="step-in m-0 flex flex-col gap-4 border-0 p-0" key={step.id}>
        <legend className="mb-1 flex flex-col">
          <span className="text-label font-semibold text-text">{step.title}</span>
          <span className="text-caption text-text-muted">{step.intro}</span>
        </legend>
        {step.questions.map((question) => (
          <QuestionField
            disabled={!canEdit}
            key={question.id}
            onChange={(value) => setValues((current) => ({ ...current, [question.id]: value }))}
            question={question}
            value={values[question.id]}
          />
        ))}
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        {stepIndex > 0 ? (
          <Button onClick={() => setStepIndex((index) => index - 1)} type="button" variant="secondary">
            Back
          </Button>
        ) : null}
        {!last ? (
          <Button onClick={() => setStepIndex((index) => index + 1)} type="button" variant="secondary">
            Next
          </Button>
        ) : null}
        <Button disabled={!canEdit || pending} type="submit" variant={last ? 'primary' : 'secondary'}>
          {pending ? 'Saving…' : 'Save answers'}
        </Button>
        {state.status !== 'idle' ? (
          <span className={cn('text-caption', state.status === 'error' ? 'text-danger' : 'text-success')} role="status">
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  )
}

function QuestionField({
  question,
  value,
  onChange,
  disabled,
}: {
  readonly question: Question
  readonly value: string | readonly string[] | number | undefined
  readonly onChange: (value: string | readonly string[] | number) => void
  readonly disabled: boolean
}) {
  const id = `q-${question.id}`
  const label = (
    <label className="flex flex-col text-meta font-medium text-text" htmlFor={question.kind === 'choice' || question.kind === 'multi' ? undefined : id}>
      {question.label}
      {question.hint ? <span className="text-caption font-normal text-text-muted">{question.hint}</span> : null}
    </label>
  )
  if (question.kind === 'scale' && question.ends) {
    const number = typeof value === 'number' ? value : 50
    return (
      <div className="flex flex-col gap-1.5">
        {label}
        <input
          aria-valuetext={`${number < 35 ? question.ends[0] : number > 65 ? question.ends[1] : 'In between'}`}
          className="accent-[var(--color-primary)]"
          disabled={disabled}
          id={id}
          max={100}
          min={0}
          onChange={(event) => onChange(Number(event.target.value))}
          type="range"
          value={number}
        />
        <div className="flex justify-between text-caption text-text-muted">
          <span>{question.ends[0]}</span>
          <span>{question.ends[1]}</span>
        </div>
      </div>
    )
  }
  if (question.kind === 'choice' || question.kind === 'multi') {
    const selected = Array.isArray(value) ? value : typeof value === 'string' ? [value] : []
    const limit = question.id === 'referenceLikes' ? 6 : 3
    return (
      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="mb-1 flex flex-col text-meta font-medium text-text">
          {question.label}
          {question.kind === 'multi' ? <span className="text-caption font-normal text-text-muted">Pick up to {limit}</span> : null}
        </legend>
        <div className="flex flex-wrap gap-2">
          {(question.options ?? []).map((option) => {
            const on = selected.includes(option)
            return (
              <button
                aria-pressed={on}
                className={cn(
                  'press min-h-9 rounded-full border px-3 text-caption font-medium transition-colors',
                  on ? 'border-primary bg-primary text-on-primary dark:border-accent dark:bg-accent dark:text-ink' : 'border-border text-text hover:border-text-muted',
                )}
                disabled={disabled}
                key={option}
                onClick={() => {
                  if (question.kind === 'choice') onChange(on ? '' : option)
                  else onChange(on ? selected.filter((item) => item !== option) : [...selected, option].slice(-limit))
                }}
                type="button"
              >
                {option}
              </button>
            )
          })}
        </div>
      </fieldset>
    )
  }
  return (
    <div className="flex flex-col gap-1.5">
      {label}
      {question.kind === 'long' ? (
        <textarea
          className="min-h-20 rounded-md border border-border bg-surface px-3 py-2 text-meta text-text"
          disabled={disabled}
          id={id}
          onChange={(event) => onChange(event.target.value)}
          value={typeof value === 'string' ? value : ''}
        />
      ) : (
        <input
          className="min-h-11 rounded-md border border-border bg-surface px-3 text-meta text-text"
          disabled={disabled}
          id={id}
          onChange={(event) => onChange(event.target.value)}
          value={typeof value === 'string' ? value : ''}
        />
      )}
    </div>
  )
}

const PARTS: { id: string; label: string; reason: string }[] = [
  { id: 'colors', label: 'Colours', reason: 'colors' },
  { id: 'fonts', label: 'Fonts', reason: 'fonts' },
  { id: 'caption', label: 'Caption style', reason: 'caption' },
  { id: 'voice', label: 'Brand voice', reason: 'voice' },
  { id: 'always', label: 'Words to always use', reason: 'words' },
  { id: 'never', label: 'Words to never use', reason: 'words' },
  { id: 'tagline', label: 'Tagline', reason: 'tagline' },
  { id: 'cta', label: 'Call to action', reason: 'tagline' },
  { id: 'intro', label: 'Intro and outro lines', reason: 'tagline' },
]

function DraftReview({
  draft,
  draftAt,
  actions,
  canEdit,
}: {
  readonly draft: BrandDraft
  readonly draftAt: string | null
  readonly actions: BrandBuilderActions
  readonly canEdit: boolean
}) {
  const [applyState, apply, applying] = useActionState(actions.apply, IDLE)
  const [followState, rebuild, rebuilding] = useActionState(actions.build, IDLE)
  const [discarding, startDiscard] = useTransition()
  const [answersTo, setAnswersTo] = useState<Record<string, string>>({})
  const kit = draft.kit

  const has: Record<string, boolean> = {
    colors: kit.colors.length > 0,
    fonts: Boolean(kit.headingFont || kit.bodyFont),
    caption: kit.captionStyle !== null,
    voice: kit.voiceTone.length > 0 || kit.voiceSamples.length > 0,
    always: kit.wordsAlways.length > 0,
    never: draft.neverWords.length > 0,
    tagline: kit.tagline !== null,
    cta: kit.cta !== null,
    intro: Boolean(kit.introText || kit.outroText),
  }

  return (
    <div className="draft-in relative flex flex-col gap-4 border-t border-border px-5 py-5" data-testid="brand-draft">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 font-heading text-subtitle text-text">Your draft kit</h3>
        {draftAt ? (
          <span className="text-caption text-text-muted">
            Written {new Date(draftAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
          </span>
        ) : null}
      </div>
      {draft.summary ? <p className="m-0 max-w-3xl text-meta text-text">{draft.summary}</p> : null}

      <form action={apply} className="flex flex-col gap-4">
        <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2 xl:grid-cols-3">
          {PARTS.filter((part) => has[part.id]).map((part, index) => (
            <li className="log-in stagger" key={part.id} style={{ '--index': index } as CSSProperties}>
              <label className="flex h-full cursor-pointer flex-col gap-2 rounded-lg border border-border bg-surface p-3 has-[:checked]:border-primary dark:has-[:checked]:border-accent">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-meta font-semibold text-text">{part.label}</span>
                  <input className="size-4 accent-[var(--color-primary)]" defaultChecked name="field" type="checkbox" value={part.id} />
                </span>
                <DraftValue draft={draft} part={part.id} />
                {draft.reasons[part.reason] ? <span className="text-caption text-text-muted">Why: {draft.reasons[part.reason]}</span> : null}
              </label>
            </li>
          ))}
        </ul>

        {draft.couldNotDecide.length > 0 ? (
          <div className="rounded-md bg-surface-subtle px-3 py-2">
            <span className="text-caption font-semibold text-text">Left empty on purpose</span>
            <ul className="m-0 mt-1 list-disc ps-5 text-caption text-text-muted">
              {draft.couldNotDecide.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={!canEdit || applying} type="submit" variant="primary">
            {applying ? 'Applying…' : 'Apply the ticked parts'}
          </Button>
          <Button
            disabled={!canEdit || discarding}
            onClick={() => startDiscard(async () => void (await actions.discard()))}
            type="button"
            variant="secondary"
          >
            <Trash2 aria-hidden="true" className="size-4" />
            Discard draft
          </Button>
          {applyState.status !== 'idle' ? (
            <span className={cn('text-meta', applyState.status === 'error' ? 'text-danger' : 'text-success')} role="status">
              {applyState.message}
            </span>
          ) : null}
        </div>
      </form>

      {draft.questions.length > 0 ? (
        <form action={rebuild} className="flex flex-col gap-3 rounded-lg border border-accent/60 bg-accent-soft/20 p-4">
          <h4 className="m-0 text-meta font-semibold text-text">A few questions from the Brand Builder</h4>
          <input
            name="followUps"
            type="hidden"
            value={JSON.stringify(
              draft.questions
                .map((question) => ({ question: question.question, answer: answersTo[question.id] ?? '' }))
                .filter((item) => item.answer.trim()),
            )}
          />
          {draft.questions.map((question) => (
            <div className="flex flex-col gap-1.5" key={question.id}>
              <label className="text-meta text-text" htmlFor={`fu-${question.id}`}>
                {question.question}
              </label>
              {question.options.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {question.options.map((option) => (
                    <button
                      aria-pressed={answersTo[question.id] === option}
                      className={cn(
                        'press min-h-9 rounded-full border px-3 text-caption font-medium',
                        answersTo[question.id] === option ? 'border-primary bg-primary text-on-primary dark:border-accent dark:bg-accent dark:text-ink' : 'border-border text-text',
                      )}
                      key={option}
                      onClick={() => setAnswersTo((current) => ({ ...current, [question.id]: option }))}
                      type="button"
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ) : null}
              <input
                className="min-h-10 rounded-md border border-border bg-surface px-3 text-meta text-text"
                id={`fu-${question.id}`}
                onChange={(event) => setAnswersTo((current) => ({ ...current, [question.id]: event.target.value }))}
                placeholder="Or say it in your own words"
                value={answersTo[question.id] ?? ''}
              />
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!canEdit || rebuilding || Object.values(answersTo).every((answer) => !answer.trim())} type="submit" variant="secondary">
              {rebuilding ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Wand2 aria-hidden="true" className="size-4" />}
              {rebuilding ? 'Rebuilding…' : 'Answer and rebuild'}
            </Button>
            {followState.status !== 'idle' ? (
              <span className={cn('text-meta', followState.status === 'error' ? 'text-danger' : 'text-success')} role="status">
                {followState.message}
              </span>
            ) : null}
          </div>
        </form>
      ) : null}
    </div>
  )
}

function DraftValue({ draft, part }: { readonly draft: BrandDraft; readonly part: string }) {
  const kit = draft.kit
  if (part === 'colors') {
    return (
      <span className="flex flex-wrap gap-2">
        {kit.colors.map((color, index) => (
          <span className="swatch-in flex items-center gap-1.5" key={`${color.hex}-${index}`} style={{ animationDelay: `${index * 80}ms` }}>
            <span aria-hidden="true" className="size-6 rounded-md border border-border" style={{ backgroundColor: color.hex }} />
            <span className="flex flex-col leading-tight">
              <span className="text-caption text-text">{color.name}</span>
              <span className="machine text-[11px] text-text-muted">{color.hex}</span>
            </span>
          </span>
        ))}
      </span>
    )
  }
  if (part === 'fonts') {
    return (
      <span className="text-meta text-text">
        {kit.headingFont ? `Headings: ${kit.headingFont}` : ''}
        {kit.headingFont && kit.bodyFont ? ' · ' : ''}
        {kit.bodyFont ? `Body: ${kit.bodyFont}` : ''}
      </span>
    )
  }
  if (part === 'caption' && kit.captionStyle) return <span className="text-meta text-text">{CAPTION_LABEL[kit.captionStyle]}</span>
  if (part === 'voice') {
    return (
      <span className="flex flex-col gap-1.5">
        <span className="flex flex-wrap gap-1.5">
          {kit.voiceTone.map((tone) => (
            <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-caption text-text" key={tone}>
              {tone}
            </span>
          ))}
        </span>
        {kit.voiceSamples.map((sample) => (
          <span className="text-meta italic text-text" key={sample}>
            “{sample}”
          </span>
        ))}
      </span>
    )
  }
  const words = part === 'always' ? kit.wordsAlways : part === 'never' ? draft.neverWords : null
  if (words) {
    return (
      <span className="flex flex-wrap gap-1.5">
        {words.map((word) => (
          <span
            className={cn('rounded-xl px-2.5 py-0.5 text-caption', part === 'never' ? 'bg-danger-soft text-on-danger-soft' : 'bg-success-soft text-on-success-soft')}
            key={word}
          >
            {word}
          </span>
        ))}
      </span>
    )
  }
  if (part === 'tagline') return <span className="text-meta text-text">{kit.tagline}</span>
  if (part === 'cta') return <span className="text-meta text-text">{kit.cta}</span>
  if (part === 'intro') {
    return (
      <span className="flex flex-col text-meta text-text">
        {kit.introText ? <span>Intro: {kit.introText}</span> : null}
        {kit.outroText ? <span>Outro: {kit.outroText}</span> : null}
      </span>
    )
  }
  return null
}
