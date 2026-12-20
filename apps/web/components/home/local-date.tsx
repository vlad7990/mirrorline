'use client'

import { useEffect, useState } from 'react'

/**
 * Today's date in the reader's own time zone (D184). The server does not know
 * where they are, and a date rendered on it is tomorrow's for anyone west of
 * Greenwich after 7 pm. So the server sends nothing and the browser fills it
 * in; the space is held, so nothing below it moves when it does.
 */
export function LocalDate() {
  const [label, setLabel] = useState<string | null>(null)

  useEffect(() => {
    setLabel(
      new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(
        new Date(),
      ),
    )
  }, [])

  return <span className="inline-block min-h-[1lh]">{label ?? '\u00a0'}</span>
}
