/**
 * What the studio frame says about this account (D183), as pure functions so
 * every sentence the sidebar prints is tested without a network.
 *
 * The frame is on every screen, so it is held to the honesty rules harder than
 * any one page: nothing here is sample data, and a read that failed says
 * nothing rather than something reassuring.
 */

/** The platforms publishing depends on. LinkedIn is post-MVP and not counted. */
export const PUBLISHING_PLATFORMS = ['instagram', 'tiktok', 'youtube'] as const

export type ConnectionTone = 'ok' | 'partial' | 'none'

export interface ConnectionSummary {
  readonly connected: number
  readonly total: number
  readonly tone: ConnectionTone
  /** "2 of 3 connected". */
  readonly label: string
  /** The status dot's accessible meaning, read with the label. */
  readonly detail: string
}

export interface ConnectionRow {
  readonly platform: string
  readonly status: string
}

/**
 * How many of the three publishing accounts are connected.
 *
 * `null` in, `null` out: a failed read is not "none connected", and the
 * sidebar hides the line rather than tell somebody their accounts are down
 * when it simply could not ask.
 */
export function connectionSummary(
  rows: readonly ConnectionRow[] | null,
): ConnectionSummary | null {
  if (rows === null) return null

  const total = PUBLISHING_PLATFORMS.length
  const connected = PUBLISHING_PLATFORMS.filter((platform) =>
    rows.some((row) => row.platform === platform && row.status === 'connected'),
  ).length

  const tone: ConnectionTone = connected === total ? 'ok' : connected === 0 ? 'none' : 'partial'
  const detail =
    tone === 'ok'
      ? 'All set'
      : tone === 'none'
        ? 'Nothing can be published yet'
        : 'Some posts cannot be published'

  return { connected, total, tone, label: `${connected} of ${total} connected`, detail }
}

/** "4", or "99+" past what the badge has room for. */
export function reviewBadge(count: number | null): string | null {
  if (count === null || !Number.isFinite(count) || count <= 0) return null
  return count > 99 ? '99+' : String(Math.floor(count))
}

export interface ShellUser {
  /** The name to show, never empty. */
  readonly name: string
  /** Shown under the name; null when the name already is the email. */
  readonly email: string | null
  readonly initials: string
  /** A signed URL for their photo (D185), or null to show the initials. */
  readonly avatarUrl: string | null
}

const INITIALS_COUNT = 2

function initialsOf(text: string): string {
  return text
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, INITIALS_COUNT)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
}

/**
 * The signed-in person, from what the account itself holds: the name they
 * signed up with, then the email. Never a fixture's name.
 */
export function shellUser(
  input: {
    readonly fullName?: string | null
    readonly email?: string | null
    readonly avatarUrl?: string | null
  } | null,
): ShellUser | null {
  if (input === null) return null

  const avatarUrl = input.avatarUrl ?? null
  const fullName = input.fullName?.trim() ?? ''
  const email = input.email?.trim() ?? ''

  if (fullName !== '') {
    return {
      name: fullName,
      email: email === '' ? null : email,
      initials: initialsOf(fullName),
      avatarUrl,
    }
  }
  if (email !== '') {
    const local = email.split('@')[0] ?? email
    return { name: email, email: null, initials: initialsOf(local) || '·', avatarUrl }
  }
  return null
}

/**
 * The second line of the workspace switcher: the niche the latest scan
 * covered, else where the business works, else nothing to say.
 */
export function workspaceSubtitle(niche: string | null, serviceArea: string | null): string {
  const scanned = niche?.trim() ?? ''
  if (scanned !== '') return scanned
  const area = serviceArea?.trim() ?? ''
  if (area !== '') return area
  return 'Workspace'
}

/** Everything the studio frame shows about this account (D183). */
export interface ShellFacts {
  readonly workspaceName: string
  /** A signed URL for the business's logo (D185), or null for initials. */
  readonly workspaceLogoUrl: string | null
  /** Whether this person may change the logo: the workspace owner. */
  readonly canEditLogo: boolean
  readonly workspaceSubtitle: string
  /** Drafts and posts waiting on a person; null when it could not be read. */
  readonly reviewCount: number | null
  readonly connections: ConnectionSummary | null
  readonly user: ShellUser | null
}
