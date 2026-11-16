// Fixed-locale formatting so server-rendered and browser-rendered text match.
const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const long = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
const full = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export const formatShortDate = (t: number) => short.format(t)
export const formatLongDate = (t: number) => long.format(t)
export const formatFullDate = (t: number) => full.format(t)
