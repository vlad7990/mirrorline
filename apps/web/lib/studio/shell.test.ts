import { describe, expect, test } from 'vitest'

import { connectionSummary, reviewBadge, shellUser, workspaceSubtitle } from './shell'

describe('connectionSummary', () => {
  test('a failed read says nothing rather than "none connected"', () => {
    expect(connectionSummary(null)).toBeNull()
  })

  test('counts only the three publishing platforms, and only connected ones', () => {
    const summary = connectionSummary([
      { platform: 'instagram', status: 'connected' },
      { platform: 'tiktok', status: 'reconnect-needed' },
      { platform: 'youtube', status: 'connected' },
      { platform: 'linkedin', status: 'connected' },
    ])
    expect(summary).toMatchObject({ connected: 2, total: 3, tone: 'partial' })
    expect(summary?.label).toBe('2 of 3 connected')
  })

  test('nothing stored is none, all three is ok', () => {
    expect(connectionSummary([])?.tone).toBe('none')
    expect(
      connectionSummary(
        ['instagram', 'tiktok', 'youtube'].map((platform) => ({ platform, status: 'connected' })),
      )?.tone,
    ).toBe('ok')
  })
})

describe('reviewBadge', () => {
  test('is hidden for nothing waiting, and for a failed read', () => {
    expect(reviewBadge(0)).toBeNull()
    expect(reviewBadge(null)).toBeNull()
  })

  test('caps at 99+', () => {
    expect(reviewBadge(4)).toBe('4')
    expect(reviewBadge(250)).toBe('99+')
  })
})

describe('shellUser', () => {
  test('prefers the name, keeps the email as the second line', () => {
    expect(shellUser({ fullName: 'Vlad Breygin', email: 'v@example.com' })).toEqual({
      name: 'Vlad Breygin',
      email: 'v@example.com',
      initials: 'VB',
      avatarUrl: null,
    })
  })

  test('falls back to the email, shown once', () => {
    expect(shellUser({ fullName: ' ', email: 'owner@spikauto.com' })).toEqual({
      name: 'owner@spikauto.com',
      email: null,
      initials: 'O',
      avatarUrl: null,
    })
  })

  test('is null with nothing to show, never a fixture name', () => {
    expect(shellUser(null)).toBeNull()
    expect(shellUser({ fullName: null, email: null })).toBeNull()
  })
})

describe('workspaceSubtitle', () => {
  test('niche, then service area, then the neutral word', () => {
    expect(workspaceSubtitle('ECU repair in South Florida', 'Miami')).toBe(
      'ECU repair in South Florida',
    )
    expect(workspaceSubtitle(null, 'Miami')).toBe('Miami')
    expect(workspaceSubtitle('  ', null)).toBe('Workspace')
  })
})
