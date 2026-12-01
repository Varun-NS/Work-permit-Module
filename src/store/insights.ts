/** Insights calculations (pure). */
import type { ActorSlot, ApprovalMapping, PermitStatus, Profile, WorkPermit } from '../types'
import { TRANSITION_BY_KEY, isWaitingFor, type ActionKey } from './lifecycle'
import { TERMINAL_STATUSES } from '../lib/status'
import { DAY, HOUR, dayKey, fromInputDate } from '../lib/time'

export type RangeKey = 'today' | '7d' | '30d' | '90d' | 'all' | 'custom'

export const RANGE_LABEL: Record<RangeKey, string> = {
  today: 'Today',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  '90d': 'Last 90 Days',
  all: 'All Time',
  custom: 'Custom Range',
}

/** Returns [from, to] as yyyy-MM-dd (IST) for the list filter; empty strings mean open-ended. */
export function rangeDates(key: RangeKey, now: number, custom: { from: string; to: string }): { from: string; to: string } {
  const today = dayKey(now)
  switch (key) {
    case 'today':
      return { from: today, to: today }
    case '7d':
      return { from: dayKey(now - 6 * DAY), to: today }
    case '30d':
      return { from: dayKey(now - 29 * DAY), to: today }
    case '90d':
      return { from: dayKey(now - 89 * DAY), to: today }
    case 'all':
      return { from: '', to: '' }
    case 'custom':
      return custom
  }
}

/** Permits raised (created) within the range. */
export function inRange(permits: WorkPermit[], r: { from: string; to: string }): WorkPermit[] {
  const from = r.from ? fromInputDate(r.from) : null
  const to = r.to ? fromInputDate(r.to, true) : null
  return permits.filter((p) => (from === null || p.createdAt >= from) && (to === null || p.createdAt <= to))
}

export interface Tile {
  key: string
  label: string
  status?: PermitStatus
  count: number
}

export function tiles(permits: WorkPermit[]): Tile[] {
  const c = (s: PermitStatus) => permits.filter((p) => p.status === s).length
  return [
    { key: 'all', label: 'All Permits', count: permits.length },
    { key: 'raised', label: 'Raised Permits', status: 'Requested', count: c('Requested') },
    { key: 'approved', label: 'Approved Permits', status: 'Approved', count: c('Approved') },
    { key: 'issued', label: 'Issued Permits', status: 'Issued', count: c('Issued') },
    { key: 'wip', label: 'WIP Permits', status: 'Work In Progress', count: c('Work In Progress') },
    { key: 'closed', label: 'Closed', status: 'Closed', count: c('Closed') },
    { key: 'expired', label: 'Expired', status: 'Expired', count: c('Expired') },
    { key: 'suspended', label: 'Suspended', status: 'Suspended', count: c('Suspended') },
  ]
}

export interface Bar {
  id: string
  name: string
  count: number
}

/** Counts per category, including categories with zero permits, sorted by count (desc) then name. */
export function countBy(permits: WorkPermit[], all: { id: string; name: string }[], key: (p: WorkPermit) => string): Bar[] {
  return all
    .map((x) => ({ id: x.id, name: x.name, count: permits.filter((p) => key(p) === x.id).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/** Open permits (not finished, not in review) whose planned end is within the next `hours`, plus overdue work. */
export function expiringSoon(permits: WorkPermit[], now: number, hours = 2): WorkPermit[] {
  return permits
    .filter((p) => !TERMINAL_STATUSES.includes(p.status) && p.status !== 'Pending Review' && p.plannedEnd - now <= hours * HOUR)
    .sort((a, b) => a.plannedEnd - b.plannedEnd)
}


// ---------------------------------------------------------------------------
// Personal ("My Insights") — counted from the status log, so each profile sees
// only what they actually did.
// ---------------------------------------------------------------------------

interface MetricDef {
  slot: ActorSlot
  /** 'create' = the Created log entry */
  key: ActionKey | 'create'
  /** Other actions counted in the same tile */
  also?: ActionKey[]
  label: string
}

/** Activity tiles per responsibility, in display order. */
const METRICS: MetricDef[] = [
  { slot: 'requester', key: 'create', label: 'Raised by me' },
  { slot: 'requester', key: 'prepare', label: 'Checklists prepared' },
  { slot: 'requester', key: 'startWork', label: 'Work started' },
  { slot: 'requester', key: 'submitWork', label: 'Work checklists submitted' },
  { slot: 'requester', key: 'extend', also: ['requestExtension'], label: 'Extensions by me' },
  { slot: 'requester', key: 'cancel', label: 'Cancelled by me' },
  { slot: 'approver', key: 'approve', label: 'Approved by me' },
  { slot: 'approver', key: 'reject', label: 'Rejected by me' },
  { slot: 'approver', key: 'sendBack', label: 'Sent back by me' },
  { slot: 'reviewer', key: 'close', label: 'Closed by me' },
  { slot: 'reviewer', key: 'reopen', label: 'Reopened by me' },
  { slot: 'issuer', key: 'issue', label: 'Issued by me' },
  { slot: 'issuer', key: 'issuerSendBack', label: 'Sent back by me' },
  { slot: 'issuer', key: 'suspend', label: 'Suspended by me' },
  { slot: 'issuer', key: 'resume', label: 'Resumed by me' },
  { slot: 'issuer', key: 'approveExtension', also: ['rejectExtension'], label: 'Extension requests decided' },
  { slot: 'approver', key: 'approveExtension', also: ['rejectExtension'], label: 'Extension requests decided' },
  { slot: 'validator', key: 'validate', label: 'Validated by me' },
  { slot: 'validator', key: 'validatorSendBack', label: 'Sent back by me' },
]

/** Responsibilities a profile holds: requester if they can raise or have raised permits; others from mappings or permits. */
export function profileSlots(profile: Profile, permits: WorkPermit[], mappings: ApprovalMapping[]): ActorSlot[] {
  const s = new Set<ActorSlot>()
  if (profile.canCreate || permits.some((p) => p.requesterId === profile.id)) s.add('requester')
  for (const slot of ['approver', 'issuer', 'validator', 'reviewer'] as const) {
    if (mappings.some((m) => m.active && m[slot] === profile.id) || permits.some((p) => p.actors[slot] === profile.id)) s.add(slot)
  }
  return (['requester', 'approver', 'reviewer', 'issuer', 'validator'] as ActorSlot[]).filter((x) => s.has(x))
}

export interface MyMetric {
  key: string
  label: string
  count: number
  permitIds: string[]
}

const inWindow = (at: number, r: { from: string; to: string }) => {
  const from = r.from ? fromInputDate(r.from) : null
  const to = r.to ? fromInputDate(r.to, true) : null
  return (from === null || at >= from) && (to === null || at <= to)
}

/** "Waiting for my action" (current) followed by one tile per action this person is responsible for, counted in the range. */
export function myMetrics(permits: WorkPermit[], profile: Profile, slots: ActorSlot[], r: { from: string; to: string }): MyMetric[] {
  const waiting = permits.filter((p) => isWaitingFor(p, profile.id))
  const out: MyMetric[] = [{ key: 'waiting', label: 'Waiting for my action', count: waiting.length, permitIds: waiting.map((p) => p.id) }]
  const seen = new Set<string>()
  for (const m of METRICS.filter((x) => slots.includes(x.slot))) {
    if (seen.has(m.key)) continue // a tile shared by two of this person's roles is shown once
    seen.add(m.key)
    const actions = [m.key === 'create' ? 'Created' : TRANSITION_BY_KEY[m.key].logAction, ...(m.also ?? []).map((k) => TRANSITION_BY_KEY[k].logAction)]
    const ids = permits.filter((p) => p.statusLog.some((l) => actions.includes(l.action) && l.byName === profile.name && inWindow(l.at, r))).map((p) => p.id)
    out.push({ key: m.key, label: m.label, count: ids.length, permitIds: ids })
  }
  return out
}

/** Permits the person was involved in during the range (any log entry by them), plus those waiting for them now. */
export function myInvolvedPermits(permits: WorkPermit[], profile: Profile, r: { from: string; to: string }): WorkPermit[] {
  return permits.filter((p) => isWaitingFor(p, profile.id) || p.statusLog.some((l) => l.byName === profile.name && inWindow(l.at, r)))
}

/** Expiring soon, limited to permits the person raised or must act on next. */
export function myExpiringSoon(permits: WorkPermit[], profile: Profile, now: number, hours = 2): WorkPermit[] {
  return expiringSoon(permits, now, hours).filter((p) => p.requesterId === profile.id || isWaitingFor(p, profile.id))
}
