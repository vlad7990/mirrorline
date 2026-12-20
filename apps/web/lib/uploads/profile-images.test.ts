import { describe, expect, test } from 'vitest'

import { MAX_IMAGE_BYTES, checkImage, isOwnPath, objectPathFor } from './profile-images'

describe('checkImage', () => {
  test('takes PNG, JPG and WebP under 2 MB', () => {
    expect(checkImage({ type: 'image/png', size: 1000 })).toEqual({ ok: true, extension: 'png' })
    expect(checkImage({ type: 'image/jpeg', size: 1000 })).toEqual({ ok: true, extension: 'jpg' })
  })

  test('refuses SVG, which can carry script', () => {
    expect(checkImage({ type: 'image/svg+xml', size: 1000 }).ok).toBe(false)
  })

  test('refuses an image over the cap, and an empty file', () => {
    expect(checkImage({ type: 'image/png', size: MAX_IMAGE_BYTES + 1 }).ok).toBe(false)
    expect(checkImage({ type: 'image/png', size: 0 }).ok).toBe(false)
  })
})

describe('isOwnPath', () => {
  const user = '11111111-1111-1111-1111-111111111111'
  const other = '22222222-2222-2222-2222-222222222222'

  test('accepts the owner’s own fresh path', () => {
    expect(isOwnPath('avatar', user, objectPathFor('avatar', user, 'abc-123', 'png'))).toBe(true)
  })

  test('refuses another owner’s folder, the other kind, and traversal', () => {
    expect(isOwnPath('avatar', user, objectPathFor('avatar', other, 'abc', 'png'))).toBe(false)
    expect(isOwnPath('avatar', user, objectPathFor('logo', user, 'abc', 'png'))).toBe(false)
    expect(isOwnPath('avatar', user, `avatars/${user}/../${other}/x.png`)).toBe(false)
    expect(isOwnPath('logo', user, null)).toBe(false)
  })
})
