/** Safety & performance analytics (pure). Everything is worked out from each permit's status log. */
import type { LocationNode, PermitStatus, WorkPermit } from '../types'
import { TRANSITION_BY_KEY, type ActionKey } from './lifecycle'
import { TICKET_LOG_ACTION } from './helpdesk'
import { DAY, HOUR, MIN, dayKey, fmtDate, fromInputDate } from '../lib/time'

const LOG = (k: ActionKey) => TRANSITION_BY_KEY[k].logAction
const firstAt = (p: WorkPermit, action: string) => p.statusLog.find((l) => l.action === action)?.at
const lastAt = (p: WorkPermit, action: string) => {
  for (let i = p.statusLog.length - 1; i >= 0; i--) if (p.statusLog[i].action === action) return p.statusLog[i].at
  return undefined
}
const has = (p: WorkPermit, actions: string[]) => p.statusLog.some((l) => actions.includes(l.action))
const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0)
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)

/** Compact duration for analytics: "45 min", "3 h 20 min", "1 d 4 h". */
export function fmtSpan(ms: number): string {
  const m = Math.max(0, Math.round(ms / MIN))
  if (m < 60) return `${m} min`
  if (m < 24 * 60) return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`
  const h = Math.round(m / 60)
  return h % 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : `${h / 24} d`
}

// ---------------------------------------------------------------------------
// Headline KPIs
// ---------------------------------------------------------------------------

const BOUNCES = [LOG('reject'), LOG('sendBack'), LOG('issuerSendBack'), LOG('validatorSendBack')]
const OPEN_WORK: PermitStatus[] = ['Work In Progress', 'Suspended']

export interface Kpi {
  key: string
  label: string
  value: string
  sub: string
  /** Shown when the tile is opened */
  drillTitle: string
  permitIds: string[]
}

export function kpis(permits: WorkPermit[], now: number): Kpi[] {
  // 1. Approved first time: decided permits (approved, rejected or sent back) that were never rejected or sent back
  const decided = permits.filter((p) => has(p, [LOG('approve'), ...BOUNCES]))
  const bounced = decided.filter((p) => has(p, BOUNCES))
  const firstTime = decided.length - bounced.length

  // 2. Lead time: raised -> work started
  const started = permits.filter((p) => firstAt(p, LOG('startWork')) !== undefined)
  const lead = mean(started.map((p) => firstAt(p, LOG('startWork'))! - p.createdAt))

  // 3. Finished on time: work checklist submitted by the planned end (incl. approved extensions); open work past its end counts as late
  const submitted = permits.filter((p) => lastAt(p, LOG('submitWork')) !== undefined && p.status !== 'Work In Progress')
  const overdue = permits.filter((p) => OPEN_WORK.includes(p.status) && p.plannedEnd < now)
  const lateDone = submitted.filter((p) => lastAt(p, LOG('submitWork'))! > p.plannedEnd)
  const finishedBase = submitted.length + overdue.length
  const late = [...lateDone, ...overdue]

  // 4. Needed an extension (of the permits that started work)
  const extended = started.filter((p) => p.extensions.length > 0)

  return [
    {
      key: 'firstTime',
      label: 'Approved first time',
      value: decided.length ? `${pct(firstTime, decided.length)}%` : '-',
      sub: decided.length ? `${firstTime} of ${decided.length} decided permits` : 'No permits decided yet',
      drillTitle: 'Rejected or sent back',
      permitIds: bounced.map((p) => p.id),
    },
    {
      key: 'lead',
      label: 'Avg lead time',
      value: started.length ? fmtSpan(lead) : '-',
      sub: started.length ? `Raised to work started · ${started.length} permit${started.length === 1 ? '' : 's'}` : 'No work started yet',
      drillTitle: 'Permits that started work',
      permitIds: started.map((p) => p.id),
    },
    {
      key: 'onTime',
      label: 'Finished on time',
      value: finishedBase ? `${pct(finishedBase - late.length, finishedBase)}%` : '-',
      sub: finishedBase ? `${late.length} late or overdue of ${finishedBase}` : 'No work finished yet',
      drillTitle: 'Finished late or still running past the end time',
      permitIds: late.map((p) => p.id),
    },
    {
      key: 'extended',
      label: 'Needed an extension',
      value: started.length ? `${pct(extended.length, started.length)}%` : '-',
      sub: started.length ? `${extended.length} of ${started.length} started permits` : 'No work started yet',
      drillTitle: 'Permits that were extended',
      permitIds: extended.map((p) => p.id),
    },
  ]
}

// ---------------------------------------------------------------------------
// Time in each stage (where permits wait)
// ---------------------------------------------------------------------------

export const STAGES: { status: PermitStatus; label: string; who: string; waiting: boolean }[] = [
  { status: 'Requested', label: 'Waiting for approval', who: 'Approver', waiting: true },
  { status: 'Approved', label: 'Readiness checklist', who: 'Requester', waiting: true },
  { status: 'Prepared', label: 'Waiting to be issued', who: 'Issuer', waiting: true },
  { status: 'Issued', label: 'Waiting for validation', who: 'Validator', waiting: true },
  { status: 'Validated', label: 'Waiting to start work', who: 'Requester', waiting: true },
  { status: 'Work In Progress', label: 'Work on site', who: 'Vendor', waiting: false },
  { status: 'Pending Review', label: 'Waiting for review', who: 'Reviewer', waiting: true },
]

export interface StageStat {
  id: string
  label: string
  who: string
  waiting: boolean
  /** Average hours per permit (for the chart) */
  hours: number
  avg: number
  longest: number
  count: number
  permitIds: string[]
}

/** Average time a permit spends in each status before moving on (only completed stays; repeat visits are added up per permit). */
export function stageTimes(permits: WorkPermit[]): StageStat[] {
  const per = new Map<PermitStatus, Map<string, number>>()
  for (const p of permits) {
    let cur: PermitStatus | null = null
    let since = 0
    for (const l of p.statusLog) {
      if (l.to === cur) continue // notes such as edits or alerts do not change the status
      if (cur) {
        const m = per.get(cur) ?? new Map<string, number>()
        m.set(p.id, (m.get(p.id) ?? 0) + (l.at - since))
        per.set(cur, m)
      }
      cur = l.to
      since = l.at
    }
  }
  return STAGES.map((s) => {
    const m = per.get(s.status) ?? new Map<string, number>()
    const xs = [...m.values()]
    const avg = mean(xs)
    return { id: s.status, label: s.label, who: s.who, waiting: s.waiting, hours: Math.round((avg / HOUR) * 10) / 10, avg, longest: xs.length ? Math.max(...xs) : 0, count: xs.length, permitIds: [...m.keys()] }
  })
}

// ---------------------------------------------------------------------------
// Raised vs closed over time
// ---------------------------------------------------------------------------

export interface TrendPoint {
  key: string
  label: string
  raised: number
  closed: number
  raisedIds: string[]
  closedIds: string[]
}

/** Raised and closed per day (per week when the range is longer than 31 days). */
export function trend(permits: WorkPermit[], r: { from: string; to: string }, now: number): { unit: 'day' | 'week'; points: TrendPoint[] } {
  const closeAction = LOG('close')
  const fromTs = r.from ? fromInputDate(r.from)! : Math.min(now, ...permits.map((p) => p.createdAt))
  const toTs = r.to ? fromInputDate(r.to, true)! : now
  const days = Math.max(1, Math.round((fromInputDate(dayKey(toTs))! - fromInputDate(dayKey(fromTs))!) / DAY) + 1)
  const unit = days > 31 ? 'week' : 'day'
  const step = unit === 'week' ? 7 : 1
  const start = fromInputDate(dayKey(fromTs))!
  const points: TrendPoint[] = []
  for (let i = 0; i < days; i += step) {
    const b0 = start + i * DAY // IST has no daylight saving, so days are always 24 h
    const b1 = start + (Math.min(i + step, days) * DAY) - 1
    const raisedIds = permits.filter((p) => p.createdAt >= b0 && p.createdAt <= b1).map((p) => p.id)
    const closedIds = permits
      .filter((p) => {
        const at = lastAt(p, closeAction)
        return p.status === 'Closed' && at !== undefined && at >= b0 && at <= b1
      })
      .map((p) => p.id)
    const label = fmtDate(b0).slice(0, 5) // dd-mm; a week is labelled by its first day
    points.push({ key: dayKey(b0), label, raised: raisedIds.length, closed: closedIds.length, raisedIds, closedIds })
  }
  return { unit, points }
}

// ---------------------------------------------------------------------------
// Exceptions (things that went off the normal path)
// ---------------------------------------------------------------------------

export interface ExceptionStat {
  id: string
  name: string
  /** Permits with at least one */
  count: number
  /** Number of times it happened */
  times: number
  permitIds: string[]
}

const EXCEPTIONS: { id: string; name: string; actions: string[] }[] = [
  { id: 'rejected', name: 'Rejected', actions: [LOG('reject')] },
  { id: 'sentBack', name: 'Sent back', actions: [LOG('sendBack'), LOG('issuerSendBack'), LOG('validatorSendBack')] },
  { id: 'suspended', name: 'Suspended (work stopped)', actions: [LOG('suspend')] },
  { id: 'afterHours', name: 'Open after work hours', actions: ['Work hours alert'] },
  { id: 'reopened', name: 'Reopened after review', actions: [LOG('reopen')] },
  { id: 'extRejected', name: 'Extension rejected', actions: [LOG('rejectExtension')] },
  { id: 'cancelled', name: 'Cancelled', actions: [LOG('cancel')] },
  { id: 'expired', name: 'Expired', actions: ['Expired automatically'] },
  { id: 'helpdesk', name: 'Helpdesk tickets raised', actions: [TICKET_LOG_ACTION] },
]

export function exceptions(permits: WorkPermit[]): ExceptionStat[] {
  return EXCEPTIONS.map((e) => {
    let times = 0
    const ids: string[] = []
    for (const p of permits) {
      const n = p.statusLog.filter((l) => e.actions.includes(l.action)).length
      if (n) {
        times += n
        ids.push(p.id)
      }
    }
    return { id: e.id, name: e.name, count: ids.length, times, permitIds: ids }
  }).sort((a, b) => b.count - a.count || EXCEPTIONS.findIndex((x) => x.id === a.id) - EXCEPTIONS.findIndex((x) => x.id === b.id))
}

// ---------------------------------------------------------------------------
// Vendor scorecard
// ---------------------------------------------------------------------------

export interface VendorRow {
  id: string
  name: string
  permits: number
  closed: number
  /** Average time from work started to work checklist submitted */
  avgWork: number | null
  onTime: number | null
  extended: number
  suspended: number
  afterHours: number
  bounced: number
  permitIds: string[]
}

export function vendorScorecard(permits: WorkPermit[], vendors: { id: string; name: string }[], now: number): VendorRow[] {
  return vendors
    .map((v) => {
      const list = permits.filter((p) => p.vendorId === v.id)
      const works = list.flatMap((p) => {
        const a = firstAt(p, LOG('startWork'))
        const b = lastAt(p, LOG('submitWork'))
        return a !== undefined && b !== undefined && b > a ? [b - a] : []
      })
      const submitted = list.filter((p) => lastAt(p, LOG('submitWork')) !== undefined && p.status !== 'Work In Progress')
      const overdue = list.filter((p) => OPEN_WORK.includes(p.status) && p.plannedEnd < now)
      const late = submitted.filter((p) => lastAt(p, LOG('submitWork'))! > p.plannedEnd).length + overdue.length
      const base = submitted.length + overdue.length
      return {
        id: v.id,
        name: v.name,
        permits: list.length,
        closed: list.filter((p) => p.status === 'Closed').length,
        avgWork: works.length ? mean(works) : null,
        onTime: base ? pct(base - late, base) : null,
        extended: list.filter((p) => p.extensions.length > 0).length,
        suspended: list.filter((p) => has(p, [LOG('suspend')])).length,
        afterHours: list.filter((p) => has(p, ['Work hours alert'])).length,
        bounced: list.filter((p) => has(p, BOUNCES)).length,
        permitIds: list.map((p) => p.id),
      }
    })
    .filter((r) => r.permits > 0)
    .sort((a, b) => b.permits - a.permits || a.name.localeCompare(b.name))
}

// ---------------------------------------------------------------------------
// Live: where work is happening now (simultaneous operations)
// ---------------------------------------------------------------------------

/** Statuses in which the area is handed over to the vendor (or stopped but still isolated). */
export const LIVE_STATUSES: PermitStatus[] = ['Issued', 'Validated', 'Work In Progress', 'Suspended']

export interface LiveArea {
  key: string
  building: string
  floor: string
  permits: WorkPermit[]
  /** Two or more permits live on the same floor */
  simultaneous: boolean
  /** Two or more at the very same location */
  sameSpot: boolean
}

export function liveAreas(permits: WorkPermit[], location: (id: string) => LocationNode | undefined): LiveArea[] {
  const groups = new Map<string, LiveArea>()
  for (const p of permits.filter((x) => LIVE_STATUSES.includes(x.status))) {
    const l = location(p.locationId)
    const building = l?.building ?? 'Unknown building'
    const floor = l?.floor ?? '-'
    const key = `${building}|${floor}`
    const g = groups.get(key) ?? { key, building, floor, permits: [], simultaneous: false, sameSpot: false }
    g.permits.push(p)
    groups.set(key, g)
  }
  return [...groups.values()]
    .map((g) => ({ ...g, simultaneous: g.permits.length > 1, sameSpot: new Set(g.permits.map((p) => p.locationId)).size < g.permits.length }))
    .sort((a, b) => b.permits.length - a.permits.length || a.building.localeCompare(b.building) || a.floor.localeCompare(b.floor))
}
