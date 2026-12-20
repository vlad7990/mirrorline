import { MobileNav } from '@/components/shell/mobile-nav'
import { Sidebar } from '@/components/shell/sidebar'
import { StudioCopilot } from '@/components/studio/copilot/studio-copilot'
import { ScheduleMovesProvider } from '@/lib/studio/schedule-moves-context'
import { getOwnedWorkspace } from '@/lib/workspace/current-workspace'
import { readClientProfile } from '@/lib/workspace/read-client-profile'

/**
 * The studio shell: every signed-in screen under /app except onboarding, which
 * has no sidebar and so sits outside this route group.
 *
 * DESIGN.md "Layout": "Desktop at 1440px: a fixed 240px left sidebar and a
 * fluid content area with 32–40px padding" and "Mobile at 390 × 844: single
 * column, 18px side padding".
 *
 * ## Two things live here rather than on a screen
 *
 * **The co-pilot**, because 18 §2.4 gives it "⌘K from anywhere in `/app/*`".
 * Anywhere means the layout; mounting it per screen would mean a shortcut
 * that worked on the pages somebody remembered to add it to.
 *
 * **Reschedules**, because approving a `move-post` proposal has to perform the
 * calendar's own move rather than a second copy of it, and the co-pilot can be
 * open on any screen when it happens. They were local state in
 * `calendar-view.tsx` until C3.
 *
 * Since B2.2 they are **persisted** — `movePostToSlot` writes the two columns a
 * member may write — and the provider's map is the optimistic layer over that
 * write, which it rolls back if the write is refused. The map still dies with
 * the page; that no longer means the move did.
 */

/**
 * The name the sidebar shows (D181): the business's own name from its
 * profile, then the workspace's name, then a neutral label. Never the demo
 * fixture's, which every account used to see.
 */
async function readWorkspaceName(): Promise<string> {
  const [workspace, profile] = await Promise.all([getOwnedWorkspace(), readClientProfile()])
  const brand = profile.brandName?.trim()
  if (brand) return brand
  const named = workspace?.name?.trim()
  return named ? named : 'Your workspace'
}

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const workspaceName = await readWorkspaceName()
  return (
    <ScheduleMovesProvider>
      {/* `studio-shell` is the hook the page-title serif hangs off (D122). It
          scopes one rule in globals.css to this route group, so the display
          face reaches the studio's h1 and nothing else in the app. */}
      <div className="studio-shell min-h-dvh lg:pl-sidebar">
        {/* The wrapper owns the responsive display, so the sidebar's own
            `flex` and a `hidden` utility never fight over one element. */}
        <div className="fixed inset-y-0 left-0 z-20 hidden lg:block">
          <Sidebar workspaceName={workspaceName} />
        </div>

        <MobileNav workspaceName={workspaceName} />

        {/* tabIndex -1: Safari scrolls to a skip-link target without moving
            focus, so the next Tab would start again from the top of the page. */}
        <main id="main" tabIndex={-1} className="min-w-0 px-[18px] py-6 sm:px-8 lg:px-10 lg:py-8">
          {children}
        </main>

        <StudioCopilot />
      </div>
    </ScheduleMovesProvider>
  )
}
