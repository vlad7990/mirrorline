/** Fired on `window` to open the studio co-pilot from outside it (D183). */
export const OPEN_STUDIO_COPILOT_EVENT = 'mirrorline:open-studio-copilot'

export function openStudioCopilot(): void {
  window.dispatchEvent(new Event(OPEN_STUDIO_COPILOT_EVENT))
}
