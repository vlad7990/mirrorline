'use client'

import { Button } from '@mirrorline/ui'
import { useState, useTransition } from 'react'

import type { ApproveDraftResult } from '@/lib/drafts/approve-reply'

/**
 * Approve on the Compliance card (D217). It calls the same `approveDraft`
 * action Review uses, so approving here writes the identical record — there
 * is no second, weaker path. One idea at a time; there is no batch approve.
 */
export function ApproveButton({
  draftId,
  approve,
}: {
  readonly draftId: string
  readonly approve: (draftId: unknown) => Promise<ApproveDraftResult>
}) {
  const [pending, start] = useTransition()
  const [reply, setReply] = useState<ApproveDraftResult | null>(null)

  if (reply?.status === 'approved') {
    return (
      <span className="text-meta font-medium text-success" role="status">
        Approved. It moves to your To film list.
      </span>
    )
  }

  return (
    <span className="flex flex-col gap-1">
      <Button
        disabled={pending}
        onClick={() => start(async () => setReply(await approve(draftId)))}
        type="button"
        variant="primary"
        size="md"
      >
        {pending ? 'Approving…' : 'Approve'}
      </Button>
      {reply ? (
        <span className="text-caption text-danger" role="alert">
          {reply.status === 'refused' ? reply.reason : reply.message}
        </span>
      ) : null}
    </span>
  )
}
