import type { Metadata } from 'next'
import { PageHeader } from '@mirrorline/ui'

import {
  addFileAction,
  addLinkAction,
  applyDraftAction,
  buildKitAction,
  discardDraftAction,
  removeSourceAction,
  saveAnswersAction,
  saveCaptionStyleAction,
} from '@/app/app/(studio)/brand-kit/actions'
import { saveClientProfileAction } from '@/app/app/(studio)/trends/actions'
import { BrandBuilder } from '@/components/brand-kit/brand-builder'
import { ConsentPanel } from '@/components/brand-kit/consent-panel'
import { KitHealth } from '@/components/brand-kit/kit-health'
import { LogoColoursPanel } from '@/components/brand-kit/logo-colours-panel'
import { PhonePreview } from '@/components/brand-kit/phone-preview'
import { WordsPanel } from '@/components/brand-kit/words-panel'
import { ClientProfileForm } from '@/components/trends/client-profile-form'
import { parseDraft } from '@/lib/brand-builder/draft'
import { parseAnswers } from '@/lib/brand-builder/questionnaire'
import { parseSources } from '@/lib/brand-builder/sources'
import { kitHealth } from '@/lib/brand-kit/kit'
import { readBrandKit } from '@/lib/brand-kit/read-kit'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { isProfileEmpty } from '@/lib/workspace/client-profile'
import { readClientProfile } from '@/lib/workspace/read-client-profile'
import { readShellFacts } from '@/lib/workspace/read-shell'

export const metadata: Metadata = { title: 'Brand kit' }

// A Brand Builder run reads files and sites, then writes: allow it a few minutes.
export const maxDuration = 300

/** The newest idea the client has not turned down: a declined title is not theirs to wear. */
async function latestIdeaTitle(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient()
    const { data } = await supabase.from('drafts').select('title').neq('status', 'rejected').order('created_at', { ascending: false }).limit(1)
    const title = (data?.[0] as { title?: unknown } | undefined)?.title
    return typeof title === 'string' && title.trim() ? title.trim() : null
  } catch {
    return null
  }
}

/**
 * S9 · Brand kit (D219).
 *
 * Every value here is the workspace's own. The demo's mock — a coach's logo,
 * palette, words and a consent record that never existed — is gone from real
 * accounts: an empty piece says "not set yet" and who would read it.
 */
export default async function BrandKitPage() {
  const [shell, profile, kitRead, idea] = await Promise.all([
    readShellFacts(),
    readClientProfile(),
    readBrandKit(),
    latestIdeaTitle(),
  ])
  const { kit, row } = kitRead
  const draft = parseDraft(row?.draft)
  const draftAt = typeof row?.draft_at === 'string' ? row.draft_at : null
  const name = profile.brandName ?? shell.workspaceName
  const health = kitHealth({ kit, profile, hasLogo: shell.workspaceLogoUrl !== null })
  const line = kit.tagline ?? idea ?? `${name} — your first hook will appear here`

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        description="Your logo, colours, caption style, voice and words. Every agent reads it on every idea and every video."
        eyebrow="Used by every agent on every video"
        title="Brand kit"
      />

      <KitHealth percent={health.percent} pieces={health.pieces} />

      <BrandBuilder
        actions={{
          addLink: addLinkAction,
          addFile: addFileAction,
          saveAnswers: saveAnswersAction,
          build: buildKitAction,
          apply: applyDraftAction,
          removeSource: removeSourceAction,
          discard: discardDraftAction,
        }}
        answers={parseAnswers(row?.answers)}
        available={kitRead.available}
        canEdit={shell.canEditLogo}
        draft={draft}
        draftAt={draftAt}
        sources={parseSources(row?.sources)}
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="grid items-start gap-5 md:grid-cols-2">
            <LogoColoursPanel
              canEdit={shell.canEditLogo}
              colors={kit.colors}
              logoUrl={shell.workspaceLogoUrl}
              name={name}
            />
            <WordsPanel always={kit.wordsAlways} never={profile.avoid} />
          </div>

          <section aria-labelledby="facts-heading" className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="m-0 font-heading text-subtitle text-text" id="facts-heading">
                What the agents know about you
              </h2>
              <p className="m-0 text-meta text-text-muted">
                The Remake Producer builds every idea on a fact from here, and Compliance checks every idea against
                it. It is the same profile the Niche Scan uses — change it in either place.
              </p>
            </div>
            <ClientProfileForm action={saveClientProfileAction} isEmpty={isProfileEmpty(profile)} profile={profile} />
          </section>

          <ConsentPanel />
        </div>

        <aside className="lg:sticky lg:top-6">
          <PhonePreview
            captionStyle={kit.captionStyle}
            colors={kit.colors}
            line={line}
            logoUrl={shell.workspaceLogoUrl}
            name={name}
            onStyle={kitRead.available && shell.canEditLogo ? saveCaptionStyleAction : undefined}
          />
        </aside>
      </div>
    </div>
  )
}
