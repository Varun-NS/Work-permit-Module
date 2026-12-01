import { TZDate } from '@date-fns/tz'
import { format } from 'date-fns'

export const TZ = 'Asia/Kolkata'
export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR

const ist = (ts: number) => new TZDate(ts, TZ)

/** dd-mm-yyyy */
export const fmtDate = (ts?: number | null) => (ts ? format(ist(ts), 'dd-MM-yyyy') : '-')
/** hh:mm (24h) */
export const fmtTime = (ts?: number | null) => (ts ? format(ist(ts), 'HH:mm') : '-')
/** dd-mm-yyyy hh:mm */
export const fmtDateTime = (ts?: number | null) => (ts ? format(ist(ts), 'dd-MM-yyyy HH:mm') : '-')

/** yyyy-MM-dd day key in IST (for date filters and "today" checks). */
export const dayKey = (ts: number) => format(ist(ts), 'yyyy-MM-dd')

/** Value for <input type="datetime-local"> in IST. */
export const toInputDateTime = (ts?: number | null) => (ts ? format(ist(ts), "yyyy-MM-dd'T'HH:mm") : '')

/** Parse a datetime-local value as IST wall-clock time. */
export function fromInputDateTime(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v)
  if (!m) return null
  return new TZDate(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], 0, TZ).getTime()
}

/** Parse yyyy-MM-dd as IST midnight (start) or end of day. */
export function fromInputDate(v: string, endOfDay = false): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return null
  const d = endOfDay ? new TZDate(+m[1], +m[2] - 1, +m[3], 23, 59, 59, TZ) : new TZDate(+m[1], +m[2] - 1, +m[3], 0, 0, 0, TZ)
  return d.getTime()
}

/** IST midnight of the day containing ts, shifted by `days`, at hh:mm. */
export function istAt(ts: number, days: number, hh: number, mm = 0): number {
  const d = ist(ts)
  return new TZDate(d.getFullYear(), d.getMonth(), d.getDate() + days, hh, mm, 0, TZ).getTime()
}

/** "2 h 15 min", "45 min" */
export function fmtDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / MIN))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h && m) return `${h} h ${m} min`
  if (h) return `${h} h`
  return `${m} min`
}
