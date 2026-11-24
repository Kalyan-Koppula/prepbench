// Fixed-locale formatting so server-rendered and browser-rendered text match.
const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const long = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
const full = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatShortDate = (t: number) => short.format(t)
export const formatLongDate = (t: number) => long.format(t)
export const formatFullDate = (t: number) => full.format(t)

// ---------- Local calendar days ----------

const pad = (n: number) => String(n).padStart(2, '0')

export function localDay(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Monday of the week containing `d`, as a local YYYY-MM-DD.
export function weekStartDay(d = new Date()): string {
  const back = (d.getDay() + 6) % 7
  return localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back))
}
