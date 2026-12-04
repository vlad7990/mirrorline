/**
 * The spend seam: the site surface's behaviour is unchanged, and the adapter
 * defaults to it.
 *
 * Packet 5A moved the studio onto `agent_runs`. The risk in that change is not
 * the studio — it has its own tests — but the **public site**, which has no
 * tenant and must keep the process-local ledger it has always had. A packet
 * that quietly started writing `agent_runs` rows for a marketing-site visitor
 * would be inventing a customer.
 *
 * So this asserts the untenanted path is untouched, and that the gate is a
 * genuine seam rather than a branch the adapter can get wrong.
 */

import { beforeEach, describe, expect, test } from 'vitest'

import { DEFAULT_MONTHLY_CAP_USD, resetLedgers, readLedger } from './spend'
import { processLocalSpendGate } from './spend-gate'

const SITE = 'public-site'
const MODEL = 'claude-haiku-4-5'
const NOW = new Date('2026-12-04T10:00:00Z')

beforeEach(() => {
  resetLedgers()
})

describe('processLocalSpendGate', () => {
  test('allows a modest call against an empty month', async () => {
    const decision = await processLocalSpendGate(SITE, {}).check(MODEL, 5_000, 2_000, NOW)

    expect(decision.allowed).toBe(true)
  })

  test('records into the same in-memory ledger /api/copilot/status reads', async () => {
    // Arrange
    const gate = processLocalSpendGate(SITE, {})

    // Act
    const monthUsd = await gate.record(
      MODEL,
      { inputTokens: 10_000, outputTokens: 2_000, cacheReadTokens: 0, cacheCreationTokens: 0 },
      NOW,
    )

    // Assert — the status endpoint reports `readLedger`, so the gate writing
    // anywhere else would make that endpoint report zero for ever.
    expect(monthUsd).toBeGreaterThan(0)
    expect(readLedger(SITE, NOW).usd).toBeCloseTo(monthUsd ?? -1, 10)
    expect(readLedger(SITE, NOW).calls).toBe(1)
  })

  test('still refuses an over-cap month, so the site keeps a ceiling', async () => {
    // Arrange — spend past the cap in one deliberately enormous record.
    const gate = processLocalSpendGate(SITE, {})
    await gate.record(
      MODEL,
      {
        // Haiku 4.5 is $1/M input, so 25M tokens is $25 — comfortably past the
        // $20 default cap, and derived rather than guessed.
        inputTokens: 25_000_000,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheCreationTokens: 0,
      },
      NOW,
    )

    // Act
    const decision = await gate.check(MODEL, 5_000, 2_000, NOW)

    // Assert
    expect(readLedger(SITE, NOW).usd).toBeGreaterThan(DEFAULT_MONTHLY_CAP_USD)
    expect(decision.allowed).toBe(false)
  })

  test('two surfaces keep separate in-memory months', async () => {
    const site = processLocalSpendGate(SITE, {})
    const other = processLocalSpendGate('another-surface', {})

    await site.record(
      MODEL,
      { inputTokens: 10_000, outputTokens: 1_000, cacheReadTokens: 0, cacheCreationTokens: 0 },
      NOW,
    )

    expect(readLedger(SITE, NOW).calls).toBe(1)
    expect(readLedger('another-surface', NOW).calls).toBe(0)

    // And `other` is unaffected by the site's spend.
    await expect(other.check(MODEL, 5_000, 2_000, NOW)).resolves.toMatchObject({ allowed: true })
  })

  /**
   * The seam's shape, asserted so the studio's gate stays substitutable.
   *
   * `noteRefusal` is optional and this implementation does not have one —
   * there is no durable place to put it. The adapter therefore has to call it
   * optionally, and this is the test that fails if someone makes it required.
   */
  test('has no noteRefusal, which the adapter must tolerate', () => {
    const gate = processLocalSpendGate(SITE, {})

    expect(gate.noteRefusal).toBeUndefined()
    expect(typeof gate.check).toBe('function')
    expect(typeof gate.record).toBe('function')
  })
})
