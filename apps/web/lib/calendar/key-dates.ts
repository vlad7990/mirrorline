/**
 * US holidays and the big shopping days, computed for any year (D211).
 *
 * Sprout lets teams mark key dates on the calendar so campaigns anchor to
 * them; this is the layer that needs no input from anyone. Computed rather
 * than listed, so it never runs out at the end of a year. A client's own
 * dates ("Hurricane season starts") are calendar notes, which need a table.
 */

export type KeyDateKind = 'holiday' | 'shopping' | 'observance'

export interface KeyDate {
  /** YYYY-MM-DD. */
  readonly date: string
  readonly name: string
  readonly kind: KeyDateKind
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** The nth weekday (0 = Sunday) of a month; n = -1 is the last. */
function nthWeekday(year: number, month: number, weekday: number, n: number): number {
  if (n > 0) {
    const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
    return 1 + ((weekday - first + 7) % 7) + (n - 1) * 7
  }
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const last = new Date(Date.UTC(year, month - 1, lastDay)).getUTCDay()
  return lastDay - ((last - weekday + 7) % 7)
}

/** Western Easter (anonymous Gregorian algorithm). */
function easter(year: number): [number, number] {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return [month, day]
}

export function keyDatesFor(year: number): readonly KeyDate[] {
  const thanksgiving = nthWeekday(year, 11, 4, 4)
  const [easterMonth, easterDay] = easter(year)
  const shift = (month: number, day: number, by: number) => {
    const at = new Date(Date.UTC(year, month - 1, day + by))
    return iso(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate())
  }
  return [
    { date: iso(year, 1, 1), name: 'New Year’s Day', kind: 'holiday' },
    { date: iso(year, 1, nthWeekday(year, 1, 1, 3)), name: 'Martin Luther King Jr. Day', kind: 'holiday' },
    { date: iso(year, 2, 14), name: 'Valentine’s Day', kind: 'observance' },
    { date: iso(year, 2, nthWeekday(year, 2, 1, 3)), name: 'Presidents’ Day', kind: 'holiday' },
    { date: iso(year, 3, 17), name: 'St. Patrick’s Day', kind: 'observance' },
    { date: iso(year, easterMonth, easterDay), name: 'Easter', kind: 'observance' },
    { date: iso(year, 5, nthWeekday(year, 5, 0, 2)), name: 'Mother’s Day', kind: 'observance' },
    { date: iso(year, 5, nthWeekday(year, 5, 1, -1)), name: 'Memorial Day', kind: 'holiday' },
    { date: iso(year, 6, nthWeekday(year, 6, 0, 3)), name: 'Father’s Day', kind: 'observance' },
    { date: iso(year, 6, 19), name: 'Juneteenth', kind: 'holiday' },
    { date: iso(year, 7, 4), name: 'Independence Day', kind: 'holiday' },
    { date: iso(year, 9, nthWeekday(year, 9, 1, 1)), name: 'Labor Day', kind: 'holiday' },
    { date: iso(year, 10, 31), name: 'Halloween', kind: 'observance' },
    { date: iso(year, 11, 11), name: 'Veterans Day', kind: 'holiday' },
    { date: iso(year, 11, thanksgiving), name: 'Thanksgiving', kind: 'holiday' },
    { date: shift(11, thanksgiving, 1), name: 'Black Friday', kind: 'shopping' },
    { date: shift(11, thanksgiving, 2), name: 'Small Business Saturday', kind: 'shopping' },
    { date: shift(11, thanksgiving, 4), name: 'Cyber Monday', kind: 'shopping' },
    { date: iso(year, 12, 24), name: 'Christmas Eve', kind: 'observance' },
    { date: iso(year, 12, 25), name: 'Christmas Day', kind: 'holiday' },
    { date: iso(year, 12, 31), name: 'New Year’s Eve', kind: 'observance' },
  ]
}

/** Key dates from `start` to `end` inclusive (YYYY-MM-DD), in order. */
export function keyDatesBetween(start: string, end: string): readonly KeyDate[] {
  const from = Number(start.slice(0, 4))
  const to = Number(end.slice(0, 4))
  const all: KeyDate[] = []
  for (let year = from; year <= to; year += 1) all.push(...keyDatesFor(year))
  return all.filter((day) => day.date >= start && day.date <= end).sort((a, b) => a.date.localeCompare(b.date))
}
