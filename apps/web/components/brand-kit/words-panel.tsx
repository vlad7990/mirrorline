import { Card } from '@mirrorline/ui'
import { Lock } from 'lucide-react'
import type { CSSProperties } from 'react'

import { LOCKED_RULES } from '@/lib/brand-kit/kit'

/**
 * Words (D219). "Never use" is the client's own avoid list — the one the
 * Compliance check reads — and beside it our rules, which no kit removes.
 */
export function WordsPanel({ always, never }: { readonly always: readonly string[]; readonly never: readonly string[] }) {
  return (
    <Card as="section" aria-labelledby="words-heading" className="flex flex-col gap-4">
      <h2 className="m-0 font-heading text-subtitle text-text" id="words-heading">
        Words
      </h2>

      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-meta font-semibold text-text">Always use</h3>
        {always.length > 0 ? (
          <ChipList items={always} tone="bg-success-soft text-on-success-soft" />
        ) : (
          <p className="m-0 text-meta text-text-muted">None yet — the Brand Builder suggests these from how you talk.</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-meta font-semibold text-text">Never use</h3>
        {never.length > 0 ? (
          <ChipList items={never} tone="bg-danger-soft text-on-danger-soft" />
        ) : (
          <p className="m-0 text-meta text-text-muted">None yet. Add them under “What the agents know about you”.</p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="m-0 flex items-center gap-1.5 text-meta font-semibold text-text">
          <Lock aria-hidden="true" className="size-3.5" />
          Our rules, on every video
        </h3>
        <ChipList items={LOCKED_RULES} tone="border border-border text-text" />
        <span className="text-caption text-text-muted">These apply to every account and cannot be switched off.</span>
      </div>
    </Card>
  )
}

function ChipList({ items, tone }: { readonly items: readonly string[]; readonly tone: string }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {items.map((item, index) => (
        <li className={`chip-in rounded-full px-3 py-1 text-meta ${tone}`} key={item} style={{ '--index': index } as CSSProperties}>
          {item}
        </li>
      ))}
    </ul>
  )
}
