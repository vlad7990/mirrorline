'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

/**
 * Keeps the Agent board fresh (D217): a refetch every 30 seconds while the
 * tab is visible, and a stale line once nothing new has landed for a minute,
 * so a dead page never passes for a live one.
 *
 * The spec asks for a Supabase Realtime subscription; `jobs` and
 * `agent_runs` are not in the realtime publication, and adding them is a
 * migration. Until then the 30-second refetch is the whole mechanism.
 */
const REFRESH_MS = 30_000
const STALE_MS = 60_000

export function BoardRefresh({ readAt }: { readonly readAt: string }) {
  const router = useRouter()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const refresh = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh()
    }, REFRESH_MS)
    const tick = window.setInterval(() => setNow(Date.now()), 10_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') router.refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(refresh)
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [router])

  const age = now - Date.parse(readAt)
  if (!(age > STALE_MS)) {
    return (
      <span className="text-caption text-text-muted" data-testid="board-fresh">
        Live · updates every 30 seconds
      </span>
    )
  }
  const minutes = Math.max(1, Math.round(age / 60_000))
  return (
    <span className="text-caption font-medium text-warning" data-testid="board-stale" role="status">
      Updated {minutes} min ago — not live right now
    </span>
  )
}
