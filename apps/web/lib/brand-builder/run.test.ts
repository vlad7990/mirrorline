import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const create = vi.fn()
vi.mock('../agents/anthropic-client', () => ({
  hasAnthropicKey: () => true,
  anthropicClient: () => ({ messages: { create } }),
}))
const recordRun = vi.fn()
vi.mock('../agents/ledger', () => ({
  checkAgentSpend: vi.fn(async () => ({ allowed: true })),
  recordRun: (...args: unknown[]) => recordRun(...args),
}))

import { projectRequestUsd } from '../copilot/spend'
import {
  BUILDER_MAX_REQUEST_USD,
  BUILDER_MODEL,
  BUILDER_PROMPT_PROJECTION,
  MAX_SEARCHES,
  RESEARCH_MAX_TOKENS,
  runBrandBuilder,
  WRITE_MAX_TOKENS,
} from './run'

const usage = { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
const reply = (text: string, stop_reason = 'end_turn') => ({ content: [{ type: 'text', text }], stop_reason, usage })
const run = () =>
  runBrandBuilder({
    service: {} as never,
    workspaceId: 'w',
    businessName: 'SPIK',
    profile: { services: [], avoid: [] } as never,
    answers: {} as never,
    sources: [],
    followUps: [],
  })

describe('runBrandBuilder', () => {
  beforeEach(() => {
    create.mockReset()
    recordRun.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  test('its largest run fits under its own per-request ceiling', () => {
    expect(
      projectRequestUsd(BUILDER_MODEL, BUILDER_PROMPT_PROJECTION, RESEARCH_MAX_TOKENS + WRITE_MAX_TOKENS, MAX_SEARCHES),
    ).toBeLessThan(BUILDER_MAX_REQUEST_USD)
  })

  test('a whole answer is a draft', async () => {
    create.mockResolvedValue(reply(JSON.stringify({ summary: 'A kit.' })))
    expect(await run()).toMatchObject({ status: 'drafted', draft: { summary: 'A kit.' } })
  })

  test('an answer cut off by the token limit is refused, and the log says so', async () => {
    create.mockResolvedValue(reply('{"summary":"A k', 'max_tokens'))
    expect((await run()).status).toBe('failed')
    expect(recordRun.mock.calls[0]?.[1]).toMatchObject({ status: 'failed', reason: 'the draft ran out of room before it finished' })
  })
})
