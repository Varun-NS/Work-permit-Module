import { useEffect, useState } from 'react'
import { now } from './clock'

/** Current (demo) time that re-renders the caller every `ms` (default 30 s), for countdowns and overdue tags. */
export function useNow(ms = 30_000): number {
  const [t, setT] = useState(now)
  useEffect(() => {
    const id = window.setInterval(() => setT(now()), ms)
    return () => window.clearInterval(id)
  }, [ms])
  return t
}
