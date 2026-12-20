import { describe, expect, test } from 'vitest'

import { buildChecklist, doneCount, nextStep } from './checklist'

const NOTHING = {
  hasProfile: false,
  hasScan: false,
  connectedAccounts: 0,
  hasUpload: false,
  hasApprovedPost: false,
}

describe('buildChecklist', () => {
  test('a new account has five open steps, starting with its profile', () => {
    const steps = buildChecklist(NOTHING)
    expect(steps).toHaveLength(5)
    expect(doneCount(steps)).toBe(0)
    expect(nextStep(steps)?.key).toBe('profile')
  })

  test('accounts are done only at three of three, and say how far along', () => {
    const steps = buildChecklist({ ...NOTHING, connectedAccounts: 2 })
    const accounts = steps.find((step) => step.key === 'accounts')
    expect(accounts?.done).toBe(false)
    expect(accounts?.detail).toMatch(/^2 of 3 connected/)
  })

  test('an unknown connection count is not done', () => {
    const accounts = buildChecklist({ ...NOTHING, connectedAccounts: null }).find(
      (step) => step.key === 'accounts',
    )
    expect(accounts?.done).toBe(false)
  })

  test('nothing is next once everything is done', () => {
    const steps = buildChecklist({
      hasProfile: true,
      hasScan: true,
      connectedAccounts: 3,
      hasUpload: true,
      hasApprovedPost: true,
    })
    expect(nextStep(steps)).toBeNull()
  })
})
