import { describe, expect, test } from 'vitest'

import { nextStep, pathToFirstPost, type PipelineCounts } from './pipeline'

const NONE: PipelineCounts = {
  ideasWaiting: 0,
  readyToFilm: 0,
  footageUploaded: 0,
  clipsChecked: 0,
  scheduled: 0,
  posted: 0,
}

describe('pathToFirstPost (D211)', () => {
  test("SPIK today: two ideas to film, nothing uploaded, nothing connected", () => {
    const steps = pathToFirstPost({ ...NONE, readyToFilm: 2 }, 0, { videoEnabled: false })
    expect(steps.map((step) => step.done)).toEqual([true, false, false, false, false])
    expect(steps[0]?.detail).toBe('2 ready to film')
    expect(steps[1]?.opensSoon).toBe(true)
    expect(steps[1]?.href).toBeNull()
    expect(steps[3]?.detail).toBe('0 of 3 connected')
    expect(nextStep(steps)?.key).toBe('film')
  })

  test('a later stage ticks the earlier ones', () => {
    const steps = pathToFirstPost({ ...NONE, clipsChecked: 1 }, 1, { videoEnabled: true })
    expect(steps.map((step) => step.done)).toEqual([true, true, true, true, false])
  })

  test('a failed account read is not "0 connected"', () => {
    const steps = pathToFirstPost(NONE, null, { videoEnabled: true })
    expect(steps[3]?.detail).toContain('Could not check')
    expect(steps[3]?.done).toBe(false)
  })
})
