import { describe, expect, test } from 'vitest'

import { absoluteClaimIn } from './video-idea'

const idea = (title: string, hook = 'A hook.', beat = 'A beat.') => ({
  title,
  hook,
  beats: [{ label: 'Hook', text: beat }],
})

describe('absolute claims (D182)', () => {
  test('catches the title SPIK’s first report shipped', () => {
    expect(absoluteClaimIn(idea('Three ABS Codes That Always Mean the Module, Not the Sensor'))).toBe(
      'Always',
    )
  })

  test('catches it in the hook and the beats too', () => {
    expect(absoluteClaimIn(idea('Fine', 'It works every time.'))).toBe('every time')
    expect(absoluteClaimIn(idea('Fine', 'Fine.', 'Results guaranteed.'))).toBe('guaranteed')
    expect(absoluteClaimIn(idea('Fine', 'Fine.', 'Fixed 100% of the time.'))).toMatch(/100/)
  })

  test('lets hedged claims and the business’s own policy through', () => {
    expect(absoluteClaimIn(idea('Three ABS Codes That Usually Mean the Module'))).toBeNull()
    expect(absoluteClaimIn(idea('Fine', "It's probably not the sensor."))).toBeNull()
    expect(absoluteClaimIn(idea('We never swap a module we can repair'))).toBeNull()
  })
})
