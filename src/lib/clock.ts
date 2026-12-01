/**
 * Demo clock. Normally the real time. A presenter/tester can shift it with
 * `?clock=+90` (minutes) in the URL to demonstrate reminders and expiry;
 * `?clock=0` returns to real time. The offset is kept for the browser tab session.
 */
const KEY = 'wp-clock-offset-min'

function readOffset(): number {
  try {
    const url = new URL(window.location.href)
    const q = url.searchParams.get('clock')
    if (q !== null) {
      const n = Number(q)
      sessionStorage.setItem(KEY, String(Number.isFinite(n) ? n : 0))
    }
    return Number(sessionStorage.getItem(KEY) || 0)
  } catch {
    return 0
  }
}

let offsetMin = typeof window !== 'undefined' ? readOffset() : 0

export const now = () => Date.now() + offsetMin * 60_000
export const clockOffsetMinutes = () => offsetMin
export const resetClock = () => {
  offsetMin = 0
  sessionStorage.removeItem(KEY)
}
