import { Card } from '@mirrorline/ui'
import { ShieldCheck } from 'lucide-react'

/**
 * Voice and likeness (D219). There is no consent store yet, so there is no
 * consent on file — for anyone. The card says exactly that, and what a
 * consent record would allow, instead of the demo's "Consent signed".
 */
export function ConsentPanel() {
  return (
    <Card as="section" aria-labelledby="consent-heading" className="flex flex-col gap-3">
      <h2 className="m-0 font-heading text-subtitle text-text" id="consent-heading">
        Voice and likeness
      </h2>
      <div className="flex items-start gap-3 rounded-md bg-surface-subtle px-3 py-3">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-text-muted" />
        <div className="flex flex-col gap-1">
          <span className="text-meta font-semibold text-text">No consent on file</span>
          <span className="text-meta text-text-muted">
            So no agent uses your voice or your face. Your videos use the footage and sound you upload, as you
            recorded them.
          </span>
        </div>
      </div>
      <ul className="m-0 flex list-disc flex-col gap-1 ps-5 text-meta text-text">
        <li>We never swap faces.</li>
        <li>A cloned voice or a likeness needs a signed consent record, for this brand’s own videos only.</li>
        <li>Any AI scene is labelled, on screen and on the platform.</li>
      </ul>
      <span className="text-caption text-text-muted">Signing consent arrives with AI voice-overs.</span>
    </Card>
  )
}
