'use client'

import { Button, Disclosure, Input, Label, Textarea } from '@mirrorline/ui'
import * as React from 'react'

import {
  IDLE_PROFILE_STATE,
  type ProfileActionResult,
} from '@/app/app/(studio)/trends/profile-form-state'
import type { ClientProfile } from '@/lib/workspace/client-profile'

/**
 * The Voice and Facts profile, on the screen that spends it (V2, P1.6).
 *
 * ## Why it lives here and not in Settings
 *
 * This is the form that makes a scan about *this* business rather than about
 * the niche in general, and the scan is one control away. A profile edited two
 * screens from its only consumer is a profile nobody fills in — and an empty
 * one has a visible cost right here: the fit scores get vaguer, and "Your
 * first 3 videos" cannot be written at all, because every draft would fail the
 * fact check. Settings is where account facts live; this is a brief.
 *
 * ## Free text, on purpose
 *
 * CLAUDE.md: the product is industry-agnostic. "How you work" is a sentence,
 * not a radio group — a dropdown reading *positive reinforcement / balanced*
 * would make this a dog-training app, and the next client is a dentist. The
 * same reasoning runs through the schema; see `client_profiles`.
 *
 * ## Collapsed once it has been answered
 *
 * A native disclosure — now the shared `Disclosure` — rather than a modal or a
 * route: the answers matter every time a scan runs and are looked at roughly
 * never. It keeps them one key away and needs no state of its own.
 *
 * ## What is required here, and the honest answer is nothing
 *
 * No field on this form is required, by the action, by the RPC or by the
 * table: `brand_name`, `service_area` and `method` are nullable, and the three
 * `jsonb` columns default to empty. So the badges say **Recommended** and
 * **Optional** and there is no "Required" among them, because inventing one
 * would be a label the code does not enforce.
 *
 * That matters more than it sounds. A business with facts it has not confirmed
 * — no published price, no certification it can show — is better served by
 * leaving the box empty than by filling it with something approximate: a blank
 * becomes SQL `NULL`, and the compliance gate grounds every price and
 * credential claim against what is stored. With nothing stored, an invented
 * price in a script is refused rather than printed.
 *
 * **What this form cannot do yet:** tell "deliberately unconfirmed" from "not
 * got round to it". There is no column for that, so there is no honest way to
 * show it — an empty field reads as "Not provided" and nothing more. A
 * persisted confirmation state is deferred rather than faked.
 */

export interface ClientProfileFormProps {
  readonly profile: ClientProfile
  /**
   * The server action, handed in rather than imported — the same security
   * decision `RunScanForm` documents at length. `server-only.test.ts` walks
   * the client import graph, and importing the action here would put this
   * component one hop from the SDK chokepoint.
   */
  readonly action: (
    previous: ProfileActionResult,
    formData: FormData,
  ) => Promise<ProfileActionResult>
  /** Whether anything has been filled in. Drives the summary line, not the form. */
  readonly isEmpty: boolean
}

/** `Reactive dog intensive — $450 for 4 sessions`, one per line. */
function servicesText(profile: ClientProfile): string {
  return profile.services
    .map((service) => (service.price ? `${service.name} — ${service.price}` : service.name))
    .join('\n')
}

/**
 * How many of the six the client has answered.
 *
 * **Only the six this form actually stores.** A completion count that included
 * a field we do not have a column for would be a progress bar measuring work
 * nobody can do — and when Packet C adds columns, this count moves with them
 * rather than having to be found and corrected.
 */
const SUPPORTED_FIELDS = 6

function filledCount(profile: ClientProfile): number {
  return [
    profile.brandName !== null,
    profile.serviceArea !== null,
    profile.method !== null,
    profile.services.length > 0,
    profile.avoid.length > 0,
    Object.keys(profile.handles).length > 0,
  ].filter(Boolean).length
}

/**
 * Recommended or Optional, never Required — see the note at the top.
 *
 * "Recommended" is the four the agents read to make a scan specific; "Optional"
 * is the two that change nothing if absent. Neither blocks Save.
 */
function FieldNote({ tier }: { readonly tier: 'recommended' | 'optional' }) {
  return (
    <span className="text-caption font-normal text-text-muted">
      {tier === 'recommended' ? 'Recommended' : 'Optional'}
    </span>
  )
}

/**
 * Neutral guidance for an empty box, and the word "error" does not appear in
 * it.
 *
 * Missing optional information is not a validation failure, so it must not
 * borrow the colour or the tone of one. `role` is deliberately absent: this is
 * static hint text, not an announcement, and a live region per empty field
 * would read the whole form aloud on every keystroke.
 */
function AddInformation({ children }: { readonly children: React.ReactNode }) {
  return <p className="m-0 text-caption text-text-muted">Add information — {children}</p>
}

export function ClientProfileForm({ profile, action, isEmpty }: ClientProfileFormProps) {
  const [state, formAction, isSaving] = React.useActionState(action, IDLE_PROFILE_STATE)

  /*
   * Open when there is nothing in it, because then it is the next thing to do;
   * closed once answered, because then it is reference.
   *
   * **State rather than `open={isEmpty}`**, and the difference is a bug I
   * shipped for ten minutes: saving the form makes the profile non-empty, the
   * server re-renders, and a prop-driven `open` then slammed the panel shut on
   * the person who had just pressed Save — taking the confirmation message
   * with it. The initial value is the server's answer; every toggle after that
   * is the reader's.
   *
   * The state stays here rather than moving into `Disclosure`: the component
   * is deliberately hook-free so it can render on a server, and this is the
   * one caller that re-renders.
   */
  const [isOpen, setIsOpen] = React.useState(isEmpty)

  const isError = state.status === 'failed'
  const filled = filledCount(profile)

  /*
   * The collapsed line, unchanged in substance: a closed panel that lists what
   * is in it is reference, and one that says nothing is a mystery with a
   * chevron on it. The count is appended rather than replacing the list,
   * because "4 of 6" tells you how much is missing and the list tells you
   * what.
   */
  const summary = isEmpty ? (
    'Not set — the scan scores fit against this, and your videos are written from it'
  ) : (
    <>
      {[
        profile.brandName,
        profile.serviceArea,
        profile.method,
        profile.services.length > 0
          ? `${profile.services.length} service${profile.services.length === 1 ? '' : 's'}`
          : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      <span className="ml-3 text-caption">
        {filled} of {SUPPORTED_FIELDS} added
      </span>
    </>
  )

  return (
    <Disclosure
      // "Edit" is text on the summary row, not a button in it: a control
      // inside a `<summary>` is two targets in one tab stop. The summary is
      // the control, and the whole row is the hit area.
      action="Edit"
      onToggle={setIsOpen}
      open={isOpen}
      summary={summary}
      title="Business profile"
    >
      <form action={formAction} aria-label="Your business" className="flex flex-col gap-4 px-5 pb-5">
        <p className="m-0 text-caption text-text-muted">
          Nothing here is required, and an empty box is a better answer than a guess — we leave out
          what you have not told us rather than filling it in.
        </p>

        {/*
          First, because it is the name on the report we hand to a prospect
          (D131) — and the only field whose absence showed up as *our* account
          label on the cover of a document about somebody else's business.
        */}
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Label htmlFor="profile-brand">What your business is called</Label>
            <FieldNote tier="recommended" />
          </div>
          <Input
            defaultValue={profile.brandName ?? ''}
            id="profile-brand"
            maxLength={120}
            name="brandName"
            placeholder="e.g. Oakline Dog Training"
            type="text"
          />
          {profile.brandName === null ? (
            <AddInformation>
              without it the cover prints your account name instead of your business name.
            </AddInformation>
          ) : (
            <p className="m-0 text-meta text-text-muted">
              Printed on your niche report and its PDF, and the agents may say it in a script.
            </p>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <Label htmlFor="profile-area">Where you work</Label>
              <FieldNote tier="recommended" />
            </div>
            <Input
              defaultValue={profile.serviceArea ?? ''}
              id="profile-area"
              maxLength={120}
              name="serviceArea"
              placeholder="e.g. Miami, or online only"
              type="text"
            />
            {profile.serviceArea === null ? (
              <AddInformation>the research looks for local examples when it knows.</AddInformation>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <Label htmlFor="profile-method">How you work</Label>
              <FieldNote tier="recommended" />
            </div>
            <Input
              defaultValue={profile.method ?? ''}
              id="profile-method"
              maxLength={400}
              name="method"
              placeholder="e.g. positive reinforcement only"
              type="text"
            />
            {profile.method === null ? (
              <AddInformation>
                every fit score has to name something about you, and this is usually it.
              </AddInformation>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Label htmlFor="profile-services">What you sell, one per line</Label>
            <FieldNote tier="recommended" />
          </div>
          <Textarea
            defaultValue={servicesText(profile)}
            id="profile-services"
            name="services"
            placeholder={'Reactive dog intensive — $450 for 4 sessions\nPuppy start — $120'}
            rows={3}
          />
          <p className="m-0 text-caption text-text-muted">
            Put the price after a dash if you publish one. The scripts quote these, so write them
            as you would say them. No price is fine — a price we were not given is one a script
            cannot use.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Label htmlFor="profile-avoid">Never recommend, one per line</Label>
            <FieldNote tier="optional" />
          </div>
          <Textarea
            defaultValue={profile.avoid.join('\n')}
            id="profile-avoid"
            name="avoid"
            placeholder={'Prong collars\nBoard-and-train'}
            rows={2}
          />
          {/*
            The field with teeth. A format contradicting the client's method is
            not a weak suggestion — it is one they would have to refuse in
            public, in their own niche.
          */}
          <p className="m-0 text-caption text-text-muted">
            Anything here is off limits for both agents: no format, topic or script will suggest it.
          </p>
        </div>

        <fieldset className="m-0 grid gap-4 border-0 p-0 md:grid-cols-3">
          <legend className="mb-1.5 flex flex-wrap items-baseline gap-x-2 p-0 text-label font-semibold text-text">
            Your accounts, if you have them
            <FieldNote tier="optional" />
          </legend>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="profile-instagram">Instagram</Label>
            <Input
              defaultValue={profile.handles.instagram ?? ''}
              id="profile-instagram"
              maxLength={60}
              name="instagram"
              placeholder="@handle"
              type="text"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="profile-tiktok">TikTok</Label>
            <Input
              defaultValue={profile.handles.tiktok ?? ''}
              id="profile-tiktok"
              maxLength={60}
              name="tiktok"
              placeholder="@handle"
              type="text"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="profile-youtube">YouTube</Label>
            <Input
              defaultValue={profile.handles.youtube ?? ''}
              id="profile-youtube"
              maxLength={60}
              name="youtube"
              placeholder="@handle"
              type="text"
            />
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={isSaving} type="submit" variant="secondary">
            {isSaving ? 'Saving…' : 'Save'}
          </Button>
          {state.message ? (
            <p
              className={
                isError ? 'm-0 text-caption text-on-danger-soft' : 'm-0 text-caption text-text-muted'
              }
              role="status"
            >
              {state.message}
            </p>
          ) : null}
        </div>
      </form>
    </Disclosure>
  )
}
