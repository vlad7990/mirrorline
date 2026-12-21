import type { Metadata } from 'next'
import { PageHeader } from '@mirrorline/ui'

import { saveClientProfileAction } from '@/app/app/(studio)/trends/actions'
import { ConsentPanel } from '@/components/brand-kit/consent-panel'
import { KitHealth } from '@/components/brand-kit/kit-health'
import { LogoColoursPanel } from '@/components/brand-kit/logo-colours-panel'
import { PhonePreview } from '@/components/brand-kit/phone-preview'
import { WordsPanel } from '@/components/brand-kit/words-panel'
import { ClientProfileForm } from '@/components/trends/client-profile-form'
import { kitHealth } from '@/lib/brand-kit/kit'
import { readBrandKit } from '@/lib/brand-kit/read-kit'
import { createSupabaseServerClient } from '@/lib/supabase/server-client'
import { isProfileEmpty } from '@/lib/workspace/client-profile'
import { readClientProfile } from '@/lib/workspace/read-client-profile'
import { readShellFacts } from '@/lib/workspace/read-shell'

export const metadata: Metadata = { title: 'Brand kit' }

async function latestIdeaTitle(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient()
    const { data } = await supabase.from('drafts').select('title').order('created_at', { ascending: false }).limit(1)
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
  const { kit } = kitRead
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
          />
        </aside>
      </div>
    </div>
  )
}
