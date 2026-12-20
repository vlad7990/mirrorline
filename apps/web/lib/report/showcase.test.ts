import { describe, expect, test } from 'vitest'

import { SHOWCASE_ENV, readShowcaseReport, showcaseReportId } from './showcase'

describe('the showcase report id', () => {
  test('is off unless the owner sets it', () => {
    expect(showcaseReportId({})).toBeNull()
    expect(showcaseReportId({ [SHOWCASE_ENV]: '' })).toBeNull()
  })

  test('accepts only a uuid, so nothing else reaches the service client', () => {
    expect(showcaseReportId({ [SHOWCASE_ENV]: 'latest' })).toBeNull()
    expect(showcaseReportId({ [SHOWCASE_ENV]: "1' or '1'='1" })).toBeNull()
    expect(
      showcaseReportId({ [SHOWCASE_ENV]: ' b3ea17ab-23db-4d56-814e-88889893247c ' }),
    ).toBe('b3ea17ab-23db-4d56-814e-88889893247c')
  })

  test('reads nothing when it is off', async () => {
    await expect(readShowcaseReport({})).resolves.toBeNull()
  })
})
