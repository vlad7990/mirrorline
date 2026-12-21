/** A month as weeks of Monday-first days (D211). Pure, UTC-dated. */

export interface MonthDay {
  readonly date: string
  readonly dayOfMonth: number
  readonly inMonth: boolean
  /** 0 = Monday. */
  readonly weekday: number
}

function iso(at: Date): string {
  return at.toISOString().slice(0, 10)
}

export function monthGrid(year: number, month: number): readonly (readonly MonthDay[])[] {
  const first = new Date(Date.UTC(year, month - 1, 1))
  const lead = (first.getUTCDay() + 6) % 7
  const start = new Date(Date.UTC(year, month - 1, 1 - lead))
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const weeks = Math.ceil((lead + lastDay) / 7)
  return Array.from({ length: weeks }, (_w, week) =>
    Array.from({ length: 7 }, (_d, weekday) => {
      const at = new Date(start)
      at.setUTCDate(start.getUTCDate() + week * 7 + weekday)
      return {
        date: iso(at),
        dayOfMonth: at.getUTCDate(),
        inMonth: at.getUTCMonth() === month - 1,
        weekday,
      }
    }),
  )
}

/** The year and month `offset` months from the one holding `today`. */
export function monthAt(today: string, offset: number): { readonly year: number; readonly month: number } {
  const at = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + offset, 1))
  return { year: at.getUTCFullYear(), month: at.getUTCMonth() + 1 }
}

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const
